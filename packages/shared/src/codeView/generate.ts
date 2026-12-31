/**
 * ADR-284 Phase 6 — the code view generator: one page of the document as one React Aria component
 * in the reference examples' shape (연구 §3 · §8.5, Decision 9). The units map 1:1:
 *
 * - a variable → `useState` (a selection is a `Selection`, a sort a `SortDescriptor`),
 * - a collection → `useListData` (local rows a rule writes) · `useAsyncList` (an endpoint) · the
 *   imported rows (read only). An endpoint with a query format (Decision 6) carries the one view
 *   its lists read in the request — `url.searchParams` · a JSON body, a variable it reads reloads
 *   (`useEffect(() => list.reload(), […])`) — and that view is the loaded items (the session's
 *   `serverView`: the server answered it, nothing filters them again),
 * - a view → `filter(…)` terms (`&&` · `||`, a skip value → `v === … ||`, an enabled flag →
 *   `!flag ||`) · `toSorted(collator…)` · `Map.groupBy` + counts · a reference → `find`,
 * - a rule → a JSX handler (a single `Set state` of the event value is the setter itself —
 *   `onChange={setSearch}`), a drop rule → `useDragAndDrop({…})` with `list.update` · `moveBefore`,
 * - a variable a control is the only writer of → the control's controlled prop too
 *   (`value={search} onChange={setSearch}`), a named RAC state → the state and its callback,
 * - a prop's value condition → the expression (`isDisabled={selectedKeys !== 'all' && …}`).
 *
 * Markup is the document's node tree (types as RAC components, scalar props); styles are not code.
 * The slots (`CodeViewSlot`) record the 1:1 positions an edit maps back to.
 */
import {
  catalogPageRecordOf,
  type CatalogPageItem,
} from "../catalog/document/pageRecord";
import { fieldReferenceOf } from "../collections/fieldReference";
import { resolveBusinessActionFields } from "../collections/businessAction";
import { limitUnitSteps } from "../collections/derivedField";
import {
  aggregateReadsUnit,
  fieldAggregateRefusal,
  fieldOptionsOf,
  unitFieldOf,
  fieldUnitSource,
  type FieldMeaningSource,
} from "../collections/fieldMeaning";
import { fieldOptionLabelText } from "../catalog/document/fieldMeaningValues";
import { catalogValidationRulesFit } from "../catalog/document/validationRules";
import { catalogUnavailableDatesFit } from "../catalog/document/unavailableDates";
import {
  CODE_VIEW_ITEM_TYPES,
  COLLECTION_TYPE_TABLE,
  GROUP_REPEAT_ITEMS,
} from "../catalog/document/collectionItems";
import { catalogHasRowTemplate } from "../catalog/commands/rowTemplate";
import {
  catalogRowProps,
  catalogRowStanding,
  isRowContentKey,
  type CatalogRowScope,
  withoutSampleContent,
} from "../catalog/document/rowSampleContent";
import {
  catalogShownTextsReader,
  catalogSiteLanguage,
} from "../catalog/document/templateLocalizedProps";
import {
  codeViewComponentFile,
  codeViewFileExports,
} from "./files/componentExports";
import {
  catalogIsEmptyState,
  catalogIsLinkedActionBar,
} from "../catalog/nesting/nestingRules";
import { isRichText } from "../catalog/document/textRuns";
import {
  CATALOG_FRAME_ELEMENT_TYPES,
  catalogFrameElementType,
} from "../catalog/document/frameElementType";
import type { RichText } from "../catalog/document/types";
import { descendantPatchOf } from "../catalog/document/types";
import { catalogActionsDeep } from "../catalog/document/interactionActions";
import { getPrimitiveBinding } from "../catalog/bindings";
import { parseDateValue, type DateValueKind } from "../state/dateValue";
import { CATALOG_DATE_VALUE_TYPES } from "../catalog/runtime/delegatedDom.runtime";
import { definitionTypeName } from "../catalog/commands/context";
import {
  getReusableEntries,
  PALETTE_REUSABLE_ORIGIN_TYPES,
} from "../catalog/componentCatalog";
import {
  catalogOverlayOpen,
  OVERLAY_BODY_TYPES,
} from "../catalog/runtime/overlayState";
import { isLibraryOrigin } from "../catalog/runtime/originViewNode";
import type { CatalogConsumerNode } from "../catalog/runtime/compositionRoot";
import {
  codeViewTypeName,
  codeViewNodeClasses,
  codeViewNodeHasStyle,
  codeViewPageNodes,
} from "./files/styles";
import {
  codeViewAddressKey,
  codeViewExpandedBoundKeys,
  codeViewExpandedRoot,
  codeViewOwnerDrawnPosition,
  codeViewEmptyStatePosition,
  codeViewRuntimePart,
  codeViewPositionBindings,
  codeViewPositionUnit,
  codeViewRuleKeys,
  codeViewSameAddress,
  codeViewSlotFills,
  codeViewTreeClasses,
} from "./files/overrides";
import { layoutContentSlotPath } from "../catalog/commands/project";
import type {
  CatalogFieldLimit,
  CatalogFieldRollup,
  AuthoredValue,
  DescendantPatchFields,
  InstanceAddress,
  CatalogEntry,
  DataBindingRef,
  InteractionAction,
  InteractionEntry,
  NodeEntry,
  DefinitionEntry,
  EntryId,
  PageEntry,
  PropWhen,
  Scalar,
  StateVariableEntry,
  ViewComparison,
  ViewAggregate,
  ViewCondition,
  ViewConditionGroup,
  ViewEntry,
  ViewQuery,
} from "../catalog/document/types";
import { isPropVar, isPropWhen } from "../catalog/document/valueType";
import { resolveField } from "../collections/resolveBoundCollection";
import {
  viewAggregateCrossed,
  viewRunSchema,
} from "../collections/view/evaluate";
import type { CatalogReader, PropWrites } from "../catalog/document/types";
import {
  DEFAULT_QUERY_SUFFIXES,
  viewQueryLimits,
  type EndpointQuerySerialization,
  type SerializationWarningCode,
} from "../collections/view/serialize";
import { isBodyType } from "../domain/predicates";
import {
  eventArgNames,
  eventArgsAreFields,
  resolveCapabilities,
} from "../interactions/capabilityRegistry";
import {
  conceptCallbackOf,
  conceptStateOf,
} from "../interactions/conceptState";
import { CodeWriter } from "./writer";
import {
  codeViewComponentsAlias,
  codeViewDefinitionFileName,
  codeViewPageNames,
  codeViewProjectNames,
} from "./files/names";
import { componentPropertiesOf } from "../catalog/document/componentProperties";
import {
  COMPONENT_EVENT_ARGS,
  componentEventAttribute,
  componentEventKeyOf,
  componentPropertyCodeName,
  templateDefinitionOf,
} from "../catalog/document/componentEvents";
import {
  formulaEngineSync,
  loadFormulaEngine,
} from "../collections/formula/engine";
import { hasFormula } from "../collections/formula/compute";
import { isLimitElementType, limitTokenOf } from "../collections/limitElements";
import { formulaShown } from "../collections/formula/names";
import { catalogInSelectValue } from "../catalog/document/selectValueShape";
import type {
  CodeViewAnchorTarget,
  CodeViewCollection,
  CodeViewInput,
  CodeViewResult,
  CodeViewViewOwner,
} from "./types";

const COLLECTION = "data:collection:";
/** The HTML elements the code writes as they are — a frame's (`frameElementType.ts`); no import. */
const HTML_ELEMENT_TAGS: ReadonlySet<string> = new Set(
  CATALOG_FRAME_ELEMENT_TYPES,
);
/** A prop write's value when it sets one. */
const writtenValue = (write: unknown): unknown =>
  write &&
  typeof write === "object" &&
  (write as { kind?: string }).kind === "set"
    ? (write as { value?: unknown }).value
    : undefined;
const FIELD = "data:field:";
/** The drops that bring items from elsewhere — their keys are read from the drag data. */
/** Why a condition is not in a request (`viewQueryLimits` codes). */
const NOT_SENT: Record<SerializationWarningCode, string> = {
  OR_GROUP: "an or of conditions",
  COMPARISON: "a comparison the format does not name",
  MULTI_FIELD: "a condition over several fields",
  REFERENCE_PATH: "a path through a reference",
  BROKEN: "a field that does not resolve",
  GET_BODY: "a GET request carries no body",
  DUPLICATE_KEY: "a parameter key the request already has",
  MULTI_VIEW: "several views",
  GROUP: "a grouping",
  MULTI_SORT: "the sorts after the first",
  KEYS: "rows by key",
  GROUP_OF: "a group's rows",
  CHILDREN_OF: "a hierarchy level the endpoint does not declare",
  FACET: "candidate values",
  AGGREGATE: "an aggregate the server does not run",
  COMPUTED: "a computed field",
  ONE_OF_LIMIT: "a list longer than the endpoint's limit",
  SORT_UNSENT: "a sort the endpoint does not take",
  PERIOD: "a period condition the request cannot carry",
};
const FOREIGN_DROPS = new Set(["onInsert", "onRootDrop", "onItemDrop"]);
const DRAG_EVENTS = new Set([
  "onReorder",
  "onMove",
  "onInsert",
  "onRootDrop",
  "onItemDrop",
  "onDragEnd",
]);
const RESERVED = new Set(
  "break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static implements interface package private protected public await item e keys key formula computed keep token capability".split(
    " ",
  ),
);

/* ─── names ─────────────────────────────────────────────────────────────────────────────── */

function identifier(raw: string, fallback: string): string {
  const words = raw
    .replace(/[^A-Za-z0-9_$\s-]/g, " ")
    .split(/[\s_-]+/)
    .filter(Boolean);
  let name = words
    .map((word, index) =>
      index === 0
        ? word.charAt(0).toLowerCase() + word.slice(1)
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join("");
  if (!name) name = fallback;
  if (/^[0-9]/.test(name)) name = `_${name}`;
  return name;
}
const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
/** ADR-296 — a label as kebab-case (`Save Button` → `save-button`). */
export function kebab(raw: string): string {
  return (
    raw
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "node"
  );
}
/** ADR-296 — the composition helpers the code calls (closed vocabulary — `capability` · `keep` · `token`). */
export const CODE_VIEW_HELPERS_MODULE = "@composition/code";
/**
 * The components' module (사용자 결정 2026-12-04): a component file per import line — RAC's parts,
 * S2's and composition's alike (the file grouping is `generated/componentFiles.ts`). A part inside
 * a component comes from the outermost one whose file exports it (S2 방식, 사용자 결정 2026-12-05 —
 * `files/componentExports.ts`).
 */
export const CODE_VIEW_COMPONENTS_MODULE = "@composition/components";
/** A component's own module: its file's (`Tag` → `@composition/components/TagGroup`). */
export function codeViewComponentModule(type: string): string {
  return `${CODE_VIEW_COMPONENTS_MODULE}/${codeViewComponentFile(type)}`;
}

class Names {
  private readonly used = new Set<string>(RESERVED);
  take(raw: string, fallback: string): string {
    const base = identifier(raw, fallback);
    let name = base;
    for (let index = 2; this.used.has(name); index += 1)
      name = `${base}${index}`;
    this.used.add(name);
    return name;
  }
}

/** A JS literal in the references' style (single quotes). */
function literal(value: unknown): string {
  if (typeof value === "string")
    return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  if (value === undefined) return "undefined";
  if (Array.isArray(value)) return `[${value.map(literal).join(", ")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .map(
        ([key, item]) =>
          `${key === "__proto__" ? `[${literal(key)}]` : property(key)}: ${literal(item)}`,
      )
      .join(", ")}}`;
  return JSON.stringify(value);
}
const property = (key: string) =>
  /^[A-Za-z_$][\w$]*$/.test(key) ? key : literal(key);
const member = (object: string, key: string) =>
  /^[A-Za-z_$][\w$]*$/.test(key)
    ? `${object}.${key}`
    : `${object}[${literal(key)}]`;

/* ─── document reading ──────────────────────────────────────────────────────────────────── */

const stateProp = conceptStateOf;
const callbackOf = conceptCallbackOf;

/**
 * A variable that is a RAC `Selection` (a key set): a key list (`string[]`), or an `array` that a
 * selection names (a control's named keys state) or writes (`!event.keys`) — or one with no JSON
 * start (the page array before 2026-10-29 was a selection). An `array` with a JSON start nothing
 * selects into is a plain array (`useState([1, 1, 2])` — a Set would drop its repeats).
 */
function isSelectionVariable(
  entry: StateVariableEntry,
  interactions: readonly InteractionEntry[],
): boolean {
  // (ADR-352 G7 — a Chart's chosen values are field values the Chart says as a plain array.)
  if (entry.source?.prop === "selectedValues") return false;
  if (entry.valueType === "string[]") return true;
  if (entry.valueType !== "array") return false;
  if (entry.source || !Array.isArray(entry.defaultValue)) return true;
  return interactions.some((rule) =>
    catalogActionsDeep(rule.actions).some(
      (action) =>
        action.opcode === "setState" &&
        action.variableId === entry.id &&
        typeof action.value === "string" &&
        /^!event\.keys$/.test(action.value),
    ),
  );
}

/** ADR-309 — the date family's props written as RAC date values in the code. */
const CODE_DATE_PROPS: ReadonlySet<string> = new Set([
  "value",
  "defaultValue",
  "minValue",
  "maxValue",
  "placeholderValue",
]);

/** A date variable's start in code — the `@internationalized/date` parser of its text's shape. */
const DATE_PARSE_FN: Record<DateValueKind, string> = {
  date: "parseDate",
  dateTime: "parseDateTime",
  time: "parseTime",
  zoned: "parseZonedDateTime",
};

class Doc {
  readonly project;
  constructor(readonly input: CodeViewInput) {
    const project = input.reader.getEntry(input.reader.projectId);
    if (project?.kind !== "project") throw new Error("CODE_VIEW_NO_PROJECT");
    this.project = project;
  }
  get(id: string): CatalogEntry | undefined {
    return this.input.reader.getEntry(id);
  }
  node(id: string): NodeEntry | undefined {
    const entry = this.get(id);
    return entry?.kind === "node" ? entry : undefined;
  }
  /** ADR-294 — the component whose template holds a node (its origin rule's `emit`). */
  componentOf(id: string): string | undefined {
    const reader = this.input.reader as unknown as {
      ownerOf?: (id: string) => string | undefined;
    };
    return reader.ownerOf
      ? templateDefinitionOf(
          id,
          (entry) => this.get(entry),
          reader.ownerOf.bind(reader),
        )
      : undefined;
  }
  typeOf(node: NodeEntry): string {
    try {
      return definitionTypeName(this.input.reader as never, node.definitionId);
    } catch {
      return "div";
    }
  }
  collection(id: string): CodeViewCollection | undefined {
    const bare = id.startsWith(COLLECTION) ? id.slice(COLLECTION.length) : id;
    return this.input.collections.find((collection) => collection.id === bare);
  }
  /** A field id (`data:field:<id>`) as its key in the collection. */
  fieldKey(collectionId: string, fieldId: string): string {
    const bare = fieldId.startsWith(FIELD)
      ? fieldId.slice(FIELD.length)
      : fieldId;
    return (
      resolveField(this.collection(collectionId)?.schema, bare)?.key ?? bare
    );
  }
  get variables(): StateVariableEntry[] {
    return this.project.stateVariableIds
      .map((id) => this.get(id))
      .filter(
        (entry): entry is StateVariableEntry => entry?.kind === "stateVariable",
      );
  }
  get interactions(): InteractionEntry[] {
    return this.project.interactionIds
      .map((id) => this.get(id))
      .filter(
        (entry): entry is InteractionEntry => entry?.kind === "interaction",
      );
  }
  view(id: string): ViewEntry | undefined {
    const entry = this.get(id);
    return entry?.kind === "view" ? entry : undefined;
  }
}

/* ─── generation ───────────────────────────────────────────────────────────────────────── */

/** ADR-310 Phase 6 — a bound list's rows in the code (`users` · `users.items`). */
interface RowFrame {
  readonly rows: string;
  /** The row field an item's key reads (the schema's `id`). */
  readonly key: string;
  /** The row field a group item's text reads (the binding's label, else the first other field). */
  readonly label: string;
  /** The row field of an item's child rows (`fieldMap.children` — a Tree's, a grouped section's). */
  readonly children?: string;
  /** Inside a render function: its item. */
  readonly row?: string;
  /** `useTreeData`'s items: a node's row is `item.value`, its child nodes `item.children`. */
  readonly tree?: boolean;
  /** The binding's roles as row fields (`fieldMap` role → field key — a Timeline's date-axis roles). */
  readonly roles?: Readonly<Record<string, string>>;
  /** The row fields the collection has (its schema's keys). */
  readonly fields?: ReadonlySet<string>;
  /** The collection the rows are of (a `{field}` token's id · a reference read their names there). */
  readonly collectionId?: string;
}
/**
 * The parts that take `items` and a render function (RAC — a Table's body, a Tabs' · TagGroup's
 * list; S2 CardView). A SelectBoxGroup takes children only.
 */
export const CODE_VIEW_ITEMS_HOSTS: ReadonlySet<string> = new Set(
  // (Only a list a binding repeats writes `items` — a StepList's Steps are authored nodes, ADR-321;
  //  a FilterBar's chips are its tree's — no RAC `items` prop, ADR-320; a Cascader's items are its
  //  hierarchy's table — no RAC component, ADR-322. A Timeline takes `items` — ADR-335.)
  COLLECTION_TYPE_TABLE.filter(
    (row) => row.repeat && row.itemsProp !== false,
  ).map((row) => row.list ?? row.owner),
);
/** The prop that keys a repeated item: a group's Radio · Checkbox `value`, a TabPanel's `itemId`. */
function rowKeyProp(type: string): string {
  return type === "TabPanel"
    ? "itemId"
    : type === "Radio" || type === "Checkbox"
      ? "value"
      : "id";
}

interface VariableCode {
  entry: StateVariableEntry;
  name: string;
  setter: string;
  selection: boolean;
  /** ADR-296 E8 — a project variable (`useProjectState()` — `state/project.ts`). */
  project?: boolean;
  /** Written by the list it names (`let {selectedKeys, setSelectedKeys} = list`). */
  fromList?: string;
  /** ADR-296 Phase 5 — a component's input (a `variable` property): `props`, not `useState`. */
  input?: boolean;
}
interface CollectionCode {
  id: string;
  collection: CodeViewCollection | undefined;
  name: string;
  /** `useListData` · `useAsyncList` (rules write it or it loads) — `items` reads `<name>.items`. */
  hook: "list" | "async" | "rows";
  /**
   * ADR-310 Phase 6 — a list a rule writes that a Tree shows by its child rows: `useTreeData`
   * (`getChildren` reads this field) — its items are tree nodes (`item.value` · `item.children`).
   */
  tree?: string;
}
/** A collection whose endpoint carries its lists' one view (the session's `serverView`). */
interface ServedView {
  limits: ReturnType<typeof viewQueryLimits>;
  format: EndpointQuerySerialization;
  method: string;
  /** The view chain, sources first (trailing count-only views left out — not a request). */
  chain: { key: string; query: ViewQuery }[];
}
interface ViewCode {
  name: string;
  owner: CodeViewViewOwner;
  collectionId: string;
  /** The rows of each group (a grouping view) — a count reads them. */
  grouped: boolean;
  /** ADR-343 — the view reads the item around the list (`!row.<field id>`): a function of it. */
  byRow?: boolean;
}

export function generateCodeView(input: CodeViewInput): CodeViewResult {
  // (A node's unwritten library texts — a placed origin's owned nodes' — as shown, 사용자 결정
  //  2026-12-07.)
  const doc = new Doc({
    ...input,
    reader: catalogShownTextsReader(input.reader as never),
  });
  // ADR-296 Phase 5 — a component's file: its origin template is the root.
  if (input.componentId) {
    const definition = doc.get(input.componentId);
    if (definition?.kind !== "definition" || !definition.templateRootId)
      throw new Error("CODE_VIEW_NO_COMPONENT");
    return new Generator(
      doc,
      codeViewComponentPage(definition),
      definition,
    ).run();
  }
  const page = doc.get(input.pageId);
  if (page?.kind !== "page") throw new Error("CODE_VIEW_NO_PAGE");
  return new Generator(doc, page).run();
}

/** A JS literal of plain data (`{name: 'content', required: false}`) — the closed declarations. */
export function jsLiteral(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(jsLiteral).join(", ")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .map(
        ([key, item]) =>
          `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : literal(key)}: ${jsLiteral(item)}`,
      )
      .join(", ")}}`;
  if (typeof value === "string") return literal(value);
  return String(value);
}

/** A component's origin as the page the generator (and the planner) reads: its template root. */
export function codeViewComponentPage(definition: DefinitionEntry): PageEntry {
  return {
    kind: "page",
    id: definition.id as unknown as EntryId<"page">,
    route: "",
    name: definition.name,
    children: definition.templateRootId ? [definition.templateRootId] : [],
  };
}

/** A component's props type (`type <Name>Props = {…}` — derived from its properties). */
function componentPropsType(definition: DefinitionEntry, name: string): string {
  const tsType = (type: string | undefined) =>
    type === "string" || type === "date"
      ? "string"
      : type === "number"
        ? "number"
        : type === "boolean"
          ? "boolean"
          : "unknown";
  const fields = (componentPropertiesOf(definition) ?? []).map((property) => {
    if (property.kind === "event")
      return `${componentEventAttribute(property)}?: (${
        property.valueType ? `value: ${tsType(property.valueType)}` : ""
      }) => void`;
    const code = componentPropertyCodeName(property);
    return `${code}?: ${
      property.kind === "text"
        ? "string"
        : property.kind === "boolean"
          ? "boolean"
          : property.kind === "variable"
            ? tsType(property.valueType)
            : "unknown"
    }`;
  });
  return `type ${name}Props = {${fields.join("; ")}};`;
}

class Generator {
  private readonly names = new Names();
  private readonly nodes: NodeEntry[] = [];
  private readonly nodeIds = new Set<string>();
  private readonly variables = new Map<string, VariableCode>();
  private readonly rowSources = new Map<string, CollectionCode>();
  /** ADR-347 — the derived blocks whose rollups read the collection's rows (`derived(item, f, all)`). */
  private readonly derivedReadsRows = new Set<string>();
  private readonly views = new Map<string, ViewCode>();
  private readonly served = new Map<string, ServedView>();
  /** Collections several different views read — none goes in the request (`MULTI_VIEW`). */
  private readonly multiView = new Set<string>();
  private readonly rules = new Map<string, InteractionEntry[]>();
  /** Props a capability writes on a node: the state that holds them (`<node>SelectedKeys`). */
  private readonly ruleStates = new Map<string, VariableCode>();
  private readonly nodeNames = new Map<string, string>();
  private readonly imports = new Map<string, Set<string>>();
  /**
   * S2 방식 (사용자 결정 2026-12-05) — the components written around the element being written
   * (outermost first), and each component name's uses: the modules each use may import it from
   * (the files of the components around it that export it, outermost first, then its own module).
   */
  private readonly holders: string[] = [];
  private readonly componentUses = new Map<
    string,
    { readonly name: string; readonly uses: (readonly string[])[] }
  >();
  /** The file's own function's name (a component's · the page's) — a tag of it takes the alias. */
  private ownName = "";
  /** Its alias in this file (`ComponentsActionButton` — past the project's own names). */
  private ownAlias = "";
  private readonly dataImports: string[] = [];
  /** ADR-291 — the json-formula helpers written once a collection has a computed column. */
  private formulaHelpers = false;
  private filterFns = new Set<string>();
  private collator = false;
  private toasts = false;
  /** A toast Do names a variant (the queue's content type carries it). */
  /** A toast Do has an action button (S2 `actionLabel` · `onAction` · `shouldCloseOnAction`). */
  private navigate = false;
  /** ADR-296 E9 — the rules of a When that holds several, as named functions (written before `return`). */
  private readonly handlerFns: {
    name: string;
    ruleId: string;
    code: string;
  }[] = [];
  /** ADR-296 E3 — a node an imperative Do calls (`formRef.current?.submit()`) → its ref name. */
  private readonly refs = new Map<string, string>();
  /** ADR-296 E4 · E13 — a Do target the code names by text → the document's target. */
  private readonly targetRefs: Record<string, unknown> = {};
  /** ADR-296 E13 — a Do the code cannot write, kept by token (`keep('do-1')`). */
  private readonly kept: Record<string, unknown> = {};
  /** ADR-296 — a token prop's name → the token. */
  private readonly tokenNames: Record<string, string> = {};
  /** ADR-296 E5 — the rules at an instance position (`address`): not the instance element's own. */
  private readonly addressRules: InteractionEntry[] = [];
  /** ADR-301 Decision 6 — an expanded overlay's body position → closed (its Open — Canvas's). */
  private readonly bodies = new Map<string, boolean>();
  /** ADR-296 Phase 4 — each node's class (사용자 결정 6) and the nodes that have a style. */
  private nodeClasses = new Map<string, string>();
  private readonly styled = new Set<string>();

  constructor(
    private readonly doc: Doc,
    private readonly page: PageEntry,
    /** ADR-296 Phase 5 — the component whose file this is (its template = the root). */
    private readonly component?: DefinitionEntry,
  ) {}

  run(): CodeViewResult {
    this.ownName = this.component
      ? (codeViewDefinitionFileName(
          this.doc.input.reader as never,
          this.component.id,
        ) ?? capital(identifier(this.component.name, "component")))
      : (codeViewPageNames(this.doc.input.reader as never).get(this.page.id) ??
        capital(identifier(this.page.name, "page")));
    const names = codeViewProjectNames(this.doc.input.reader as never);
    this.ownAlias = codeViewComponentsAlias(
      this.ownName,
      new Set([
        ...names.pages.values(),
        ...names.layouts.values(),
        ...names.components.values(),
      ]),
    );
    this.collect();
    const body = new CodeWriter();
    body.in();
    this.writeState(body);
    this.writeRefs(body);
    this.writeCollections(body);
    const views = body.fragment();
    this.writeViews(views);
    const dnd = body.fragment();
    this.writeDragAndDrop(dnd);
    const jsx = body.fragment();
    jsx.in();
    this.writeJsx(jsx);
    // (The filter functions · collator are known once the views are written.)
    if (this.filterFns.size)
      body.anchorLine(
        `let {${[...this.filterFns].sort().join(", ")}} = useFilter({sensitivity: 'base'});`,
        { kind: "derived", key: "useFilter:base" },
      );
    for (const [sensitivity, fns] of this.sensitiveFns)
      body.anchorLine(
        `let {${[...fns].map(([op, name]) => `${op}: ${name}`).join(", ")}} = useFilter({sensitivity: '${sensitivity}'});`,
        { kind: "derived", key: `useFilter:${sensitivity}` },
      );
    if (this.collator)
      body.anchorLine("let collator = useCollator();", {
        kind: "derived",
        key: "collator",
      });
    if (this.navigate)
      body.anchorLine("let navigate = useNavigate();", {
        kind: "derived",
        key: "navigate",
      });
    body.append(views);
    body.append(dnd);
    // ADR-296 E9 — the rules of a When that holds several (each a named function).
    for (const fn of this.handlerFns) {
      const at = body.length;
      body.write(fn.code);
      body.anchor(at, { kind: "handler", interactionId: fn.ruleId });
      body.end();
    }
    // ADR-296 E5 — a rule at an instance position is the position's (Phase 5: the instance's
    // `overrides`), not the instance element's handler: named here, read only (page edits keep it).
    for (const rule of this.addressRules)
      if (!codeViewAddressKey(this.doc.input.reader as never, rule.address!))
        body.line(
          `// composition: ${rule.trigger} of the instance position ${this.addressRef(rule.ownerId, rule.address!)} — its rule stays (ADR-296 Phase 5)`,
        );
    body.line();
    body.line("return (");
    body.append(jsx);
    body.line(");");
    body.out();

    const out = new CodeWriter();
    this.writeImports(out);
    out.line();
    if (this.component?.usage === "layout") {
      // A layout's file is what `App.tsx` imports (`element: <Name />`) — no props of its own.
      out.line(`export default function ${this.ownName}() {`);
    } else if (this.component) {
      // ADR-296 Phase 5 — the component's function and its props (derived from its properties).
      const name = this.ownName;
      out.anchorLine(componentPropsType(this.component, name), {
        kind: "derived",
        key: "propsType",
      });
      out.line();
      out.line(`export function ${name}(props: ${name}Props) {`);
    } else out.line(`export default function ${this.ownName}() {`);
    out.append(body);
    out.line("}");
    const variables: Record<string, string> = {};
    for (const variable of this.variables.values())
      variables[variable.name] = variable.entry.id;
    const states: Record<string, { nodeId: string; prop: string }> = {};
    for (const [key, state] of this.ruleStates) {
      const [nodeId = "", prop = ""] = key.split("\u0000");
      states[state.name] = { nodeId, prop };
    }
    const handlers: Record<string, string> = {};
    for (const fn of this.handlerFns) handlers[fn.name] = fn.ruleId;
    const refs: Record<string, string> = {};
    for (const [nodeId, name] of this.refs) refs[name] = nodeId;
    const fields: Record<string, Record<string, string>> = {};
    for (const collection of this.doc.input.collections) {
      const map: Record<string, string> = {};
      for (const field of collection.schema)
        if (field.id) map[field.key] = `${FIELD}${field.id}`;
      fields[`${COLLECTION}${collection.id}`] = map;
    }
    const done = out.done();
    // ADR-301 Decision 6 — each expanded overlay's body: its inside's range (the opening tag's
    // line end → the closing tag's line start) and whether it is closed (folded by the editor).
    const folds = done.anchors.flatMap((anchor) => {
      const target = anchor.target;
      if (target.kind !== "position") return [];
      const key = codeViewPositionUnit(target.ownerId, target.key);
      const closed = this.bodies.get(key);
      if (closed === undefined) return [];
      const from = done.code.indexOf("\n", anchor.start);
      const to = done.code.lastIndexOf("\n", anchor.end - 1);
      return from >= 0 && to > from ? [{ key, from, to, closed }] : [];
    });
    return {
      ...done,
      ...(folds.length ? { folds } : {}),
      symbols: {
        variables,
        fields,
        ...(Object.keys(states).length ? { states } : {}),
        ...(Object.keys(handlers).length ? { handlers } : {}),
        ...(Object.keys(refs).length ? { refs } : {}),
        ...(Object.keys(this.targetRefs).length
          ? { targets: this.targetRefs }
          : {}),
        ...(Object.keys(this.kept).length ? { kept: this.kept } : {}),
        ...(Object.keys(this.tokenNames).length
          ? { tokens: this.tokenNames }
          : {}),
      },
    };
  }

  /* ── collect ── */

  /** A layout file: the template node its pages' content goes in (`<Outlet />`). */
  private outletId?: string;

  private writeOutlet(out: CodeWriter): void {
    this.import("react-router", "Outlet");
    out.anchorLine("<Outlet />", { kind: "derived", key: "outlet" });
  }

  private collect(): void {
    if (this.component?.usage === "layout")
      this.outletId = layoutContentSlotPath(
        this.doc.input.reader as never,
        this.component.id as EntryId<"definition">,
      )?.at(-1);
    // ADR-296 Phase 4 — the page's style file names each styled node by its class.
    const reader = this.doc.input.reader as never;
    this.nodeClasses = codeViewNodeClasses(reader, this.page.id);
    for (const node of codeViewPageNodes(reader, this.page.id))
      if (codeViewNodeHasStyle(reader, node)) this.styled.add(node.id);
    if (this.styled.size) {
      const name = this.component
        ? codeViewDefinitionFileName(reader, this.component.id)
        : codeViewPageNames(reader).get(this.page.id);
      if (name) this.dataImports.push(`import './${name}.css';`);
    }
    const visit = (id: string) => {
      const node = this.doc.node(id);
      if (!node || this.nodeIds.has(id)) return;
      this.nodes.push(node);
      this.nodeIds.add(id);
      node.children.forEach(visit);
      // (ADR-296 Phase 5 — an instance's slot fills are its children in the code.)
      for (const fill of node.descendantOverrides)
        if (fill.kind === "fillSlot") fill.childIds.forEach(visit);
    };
    this.page.children.forEach(visit);
    for (const node of this.nodes) {
      const type = this.doc.typeOf(node);
      this.nodeNames.set(node.id, this.names.take(node.name ?? type, "node"));
    }
    for (const rule of this.doc.interactions)
      if (this.nodeIds.has(rule.ownerId) && rule.address)
        this.addressRules.push(rule);
      else if (this.nodeIds.has(rule.ownerId)) {
        const list = this.rules.get(rule.ownerId) ?? [];
        list.push(rule);
        this.rules.set(rule.ownerId, list);
      }
    // Variables: the page's, its nodes' (and named states of its nodes).
    const interactions = this.doc.interactions;
    for (const entry of this.doc.variables) {
      if (entry.ownerId !== this.page.id && !this.nodeIds.has(entry.ownerId))
        continue;
      // ADR-296 Phase 5 — a component's input variable is its `variable` property (`props`).
      const property = entry.input
        ? (componentPropertiesOf(this.component) ?? []).find(
            (item) => item.variableId === entry.id,
          )
        : undefined;
      const name = this.names.take(
        property ? componentPropertyCodeName(property) : entry.name,
        "state",
      );
      this.variables.set(entry.id, {
        entry,
        name,
        setter: `set${capital(name)}`,
        selection: isSelectionVariable(entry, interactions),
        ...(property ? { input: true } : {}),
      });
    }
    // ADR-296 E8 — the project variables the page reads or writes (`useProjectState()`).
    const pageText = JSON.stringify([
      this.nodes.map((node) => [node.props, node.binding]),
      [...this.rules.values()].flat().map((rule) => rule.actions),
    ]);
    for (const id of this.doc.project.projectVariableIds ?? []) {
      const entry = this.doc.get(id);
      if (entry?.kind !== "projectVariable") continue;
      const read =
        pageText.includes(`"${id}"`) ||
        pageText.includes(`!var.${id}`) ||
        new RegExp(
          `\\{\\{\\s*${entry.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        ).test(pageText);
      if (!read) continue;
      const name = this.names.take(entry.name, "state");
      this.variables.set(id, {
        entry: {
          kind: "stateVariable",
          id: id as never,
          ownerId: this.page.id,
          name: entry.name,
          valueType: entry.valueType,
          defaultValue: (entry.defaultValue ?? "") as never,
        },
        name,
        setter: `set${capital(name)}`,
        selection: false,
        project: true,
      });
    }
    // Collections: the bound ones, the ones a rule writes, the views' sources.
    const written = new Set<string>();
    for (const rules of this.rules.values())
      for (const rule of rules)
        for (const action of catalogActionsDeep(rule.actions))
          if ("collectionId" in action && action.collectionId)
            written.add(action.collectionId);
    const addRowSource = (collectionId: string) => {
      if (this.rowSources.has(collectionId)) return;
      const collection = this.doc.collection(collectionId);
      const base = this.names.take(
        collection?.name ?? collectionId.slice(COLLECTION.length),
        "rows",
      );
      const hook = collection?.endpoint
        ? "async"
        : written.has(collectionId)
          ? "list"
          : "rows";
      // (A Tree over its child rows: the reference's `useTreeData` — ADR-310 Phase 6.)
      const tree =
        hook === "list"
          ? this.nodes.find(
              (node) =>
                node.binding?.collectionId === collectionId &&
                node.binding.fieldMap?.children &&
                this.doc.typeOf(node) === "Tree",
            )?.binding?.fieldMap?.children
          : undefined;
      this.rowSources.set(collectionId, {
        id: collectionId,
        collection,
        name: base,
        hook,
        ...(tree ? { tree: this.doc.fieldKey(collectionId, tree) } : {}),
      });
    };
    for (const node of this.nodes)
      if (node.binding) addRowSource(node.binding.collectionId);
    for (const id of written) addRowSource(id);
    if (this.itemTitle) addRowSource(this.itemTitle.collectionId);
    // Views: shared ones (sources first) and the built-in ones.
    const shared = (viewId: string): ViewCode | undefined => {
      const existing = this.views.get(viewId);
      if (existing) return existing;
      const view = this.doc.view(viewId);
      if (!view) return undefined;
      const source =
        "viewId" in view.source ? shared(view.source.viewId) : undefined;
      const collectionId =
        "collectionId" in view.source
          ? view.source.collectionId
          : source?.collectionId;
      if (!collectionId) return undefined;
      addRowSource(collectionId);
      const code: ViewCode = {
        name: this.names.take(view.name, "view"),
        owner: { viewId: view.id },
        collectionId,
        grouped: !!view.groupBy,
        ...(this.queryReads(view, "!row.") || source?.byRow
          ? { byRow: true }
          : {}),
      };
      this.views.set(viewId, code);
      return code;
    };
    for (const node of this.nodes) {
      const binding = node.binding;
      if (!binding) continue;
      if (binding.viewId) shared(binding.viewId);
      else if (binding.view && !this.views.has(node.id)) {
        const collection = this.rowSources.get(binding.collectionId)!;
        this.views.set(node.id, {
          name: this.names.take(`${collection.name}View`, "view"),
          owner: { nodeId: node.id },
          collectionId: binding.collectionId,
          grouped: !!binding.view.groupBy,
          ...(this.queryReads(binding.view, "!row.") ? { byRow: true } : {}),
        });
      }
    }
    // ADR-343 — a rollup reads the rows it gathers, a limit path the row it points at: row sources too.
    const queue = [...this.rowSources.keys()];
    for (let at = 0; at < queue.length; at += 1)
      for (const dependency of this.derivedDependencies(queue[at]!))
        if (!this.rowSources.has(dependency)) {
          addRowSource(dependency);
          queue.push(dependency);
        }
    this.collectServed();
    // A named selection of a list a rule writes is the list's own (`useListData` selection).
    for (const variable of this.variables.values()) {
      const source = variable.entry.source;
      const node = source ? this.doc.node(source.nodeId) : undefined;
      const collection = node?.binding
        ? this.rowSources.get(node.binding.collectionId)
        : undefined;
      if (source?.prop === "selectedKeys" && collection?.hook === "list")
        variable.fromList = collection.name;
    }
    // A capability's target prop that no variable names: a state of its own.
    for (const rules of this.rules.values())
      for (const rule of rules)
        for (const action of catalogActionsDeep(rule.actions)) {
          if (action.opcode !== "capability" || !("nodeId" in action.target))
            continue;
          const target = this.doc.node(action.target.nodeId);
          if (!target || !this.nodeIds.has(target.id)) continue;
          const def = resolveCapabilities(this.doc.typeOf(target))[
            action.capabilityId
          ];
          if (def?.imperative && !this.refs.has(target.id))
            this.refs.set(
              target.id,
              this.names.take(`${this.nodeNames.get(target.id)}Ref`, "ref"),
            );
          if (!def || def.imperative) continue;
          const prop = def.prop.startsWith("style.") ? "isVisible" : def.prop;
          const key = `${target.id}\u0000${prop}`;
          if (this.ruleStates.has(key) || this.namedStateOf(target.id, prop))
            continue;
          const name = this.names.take(
            `${this.nodeNames.get(target.id)}${capital(prop)}`,
            "state",
          );
          // ADR-287 — the state's kind is the Do's (a number · a boolean · a choice's text), its start
          //   the node's authored value (RAC's pattern: `useState(<the prop's value>)`).
          const valueType =
            prop === "selectedKeys"
              ? "string[]"
              : prop === "isVisible" ||
                  typeof def.value === "boolean" ||
                  (def.value === "!self" && !def.prop.startsWith("style."))
                ? "boolean"
                : def.param?.kind === "number"
                  ? "number"
                  : "string";
          const authored =
            this.propValue(target, prop) ??
            getPrimitiveBinding(this.doc.typeOf(target))?.props.accepts[prop]
              ?.default;
          const defaultValue =
            prop === "selectedKeys"
              ? []
              : prop === "isVisible"
                ? true
                : valueType === "boolean"
                  ? authored === true
                  : valueType === "number"
                    ? typeof authored === "number"
                      ? authored
                      : 0
                    : typeof authored === "string"
                      ? authored
                      : "";
          this.ruleStates.set(key, {
            entry: {
              kind: "stateVariable",
              id: `capability:${key}` as never,
              ownerId: target.id,
              name,
              valueType,
              defaultValue,
            },
            name,
            setter: `set${capital(name)}`,
            selection: prop === "selectedKeys",
          });
        }
  }

  private namedStateOf(nodeId: string, prop: string): VariableCode | undefined {
    for (const variable of this.variables.values())
      if (
        variable.entry.source?.nodeId === nodeId &&
        variable.entry.source.prop === prop
      )
        return variable;
    return this.ruleStates.get(`${nodeId}\u0000${prop}`);
  }

  private import(from: string, name: string): void {
    const names = this.imports.get(from) ?? new Set<string>();
    names.add(name);
    this.imports.set(from, names);
  }

  /* ── imports ── */

  private writeImports(out: CodeWriter): void {
    const order = [
      "react",
      "@internationalized/date",
      "react-aria",
      "react-aria-components",
      "react-aria-components/useListData",
      "react-aria-components/useTreeData",
      "react-aria-components/useAsyncList",
      "react-aria-components/useDragAndDrop",
      "react-router",
      CODE_VIEW_HELPERS_MODULE,
      "../Toast",
    ];
    if (this.filterFns.size || this.sensitiveFns.size)
      this.import("react-aria", "useFilter");
    if (this.collator) this.import("react-aria", "useCollator");
    if (this.toasts) this.import("../Toast", "queue");
    if (this.navigate) this.import("react-router", "useNavigate");
    this.importComponents();
    // The component files sit where RAC's components did — after `react-aria`, by file name.
    const rank = (from: string) =>
      from.startsWith(CODE_VIEW_COMPONENTS_MODULE + "/")
        ? order.indexOf("react-aria") + 0.5
        : order.indexOf(from);
    for (const from of [...this.imports.keys()].sort(
      (a, b) => rank(a) - rank(b) || a.localeCompare(b),
    )) {
      const names = [...this.imports.get(from)!].sort();
      const types = names.filter((name) => name.startsWith("type "));
      const values = names.filter((name) => !name.startsWith("type "));
      out.anchorLine(
        `import {${[...values, ...types].join(", ")}} from '${from}';`,
        { kind: "derived", key: `import:${from}` },
      );
    }
    for (const line of this.dataImports)
      out.anchorLine(line, { kind: "derived", key: `import:${line}` });
  }

  /* ── state ── */

  private writeState(out: CodeWriter): void {
    // ADR-296 Phase 2 — a page that reads its route's parameters (`{{ params.id }}`) declares them.
    if (this.readsParams()) {
      this.import("react-router", "useParams");
      out.anchorLine("let params = useParams();", {
        kind: "derived",
        key: "params",
      });
    }
    const project = [...this.variables.values()].filter((item) => item.project);
    if (project.length) {
      this.dataImports.push("import {useProjectState} from './state/project';");
      out.anchorLine(
        `let {${project.map((item) => `${item.name}, ${item.setter}`).join(", ")}} = useProjectState();`,
        { kind: "derived", key: "projectState" },
      );
    }
    // ADR-296 Phase 5 — a component's inputs are its props.
    const inputs = [...this.variables.values()].filter((item) => item.input);
    if (inputs.length)
      out.anchorLine(
        `let {${inputs.map((item) => item.name).join(", ")}} = props;`,
        { kind: "derived", key: "props" },
      );
    const states = [
      ...[...this.variables.values()].filter(
        (item) => !item.project && !item.input,
      ),
      ...this.ruleStates.values(),
    ];
    if (!states.length) return;
    this.import("react", "useState");
    for (const variable of states) {
      if (variable.fromList) continue;
      const { entry } = variable;
      out.start();
      const from = out.length;
      out.write("let [");
      const isVariable = !entry.id.startsWith("capability:");
      if (isVariable)
        out.slot(variable.name, { kind: "variableName", variableId: entry.id });
      else out.write(variable.name);
      out.write(`, ${variable.setter}] = useState`);
      const initial = this.initialValue(variable);
      if (variable.selection) {
        this.import("react-aria-components", "type Selection");
        out.write("<Selection>(");
      } else if (entry.valueType === "selectionKeys") {
        out.write("<string[] | 'all'>(");
      } else if (entry.valueType === "autoFocus") {
        out.write("<boolean | 'first' | 'last'>(");
      } else if (this.isSortVariable(entry)) {
        this.import("react-aria-components", "type SortDescriptor");
        out.write("<SortDescriptor>(");
      } else if (entry.valueType === "date") {
        const time =
          typeof entry.defaultValue === "string" &&
          parseDateValue(entry.defaultValue)?.kind === "time";
        this.import(
          "@internationalized/date",
          time ? "type Time" : "type DateValue",
        );
        out.write(time ? "<Time | null>(" : "<DateValue | null>(");
      } else out.write("(");
      if (initial && isVariable)
        out.slot(initial, { kind: "variableDefault", variableId: entry.id });
      else out.write(initial);
      out.write(");");
      out
        .anchor(
          from,
          isVariable
            ? { kind: "variable", variableId: entry.id }
            : { kind: "derived", key: `state:${entry.id}` },
        )
        .end();
    }
  }

  /** ADR-296 E3 — `let formRef = useRef<HTMLFormElement>(null);` for a node an imperative Do calls. */
  private writeRefs(out: CodeWriter): void {
    if (!this.refs.size) return;
    this.import("react", "useRef");
    for (const [nodeId, name] of this.refs) {
      const node = this.doc.node(nodeId);
      const element =
        node && this.doc.typeOf(node) === "Form"
          ? "HTMLFormElement"
          : "HTMLElement";
      out.anchorLine(`let ${name} = useRef<${element}>(null);`, {
        kind: "derived",
        key: `ref:${nodeId}`,
      });
    }
  }

  /* ── target references (ADR-296 E4 · E13) ── */

  /** A template node's label in a reference path (its name, else its type — kebab-case). */
  private templateLabel(id: string): string {
    const entry = id.startsWith("lib:")
      ? this.doc.input.reader.library.templates.get(id as never)
      : this.doc.get(id);
    const named =
      entry && "name" in entry && typeof entry.name === "string"
        ? entry.name
        : undefined;
    let type = "node";
    try {
      type = definitionTypeName(
        this.doc.input.reader as never,
        (entry as { definitionId: NodeEntry["definitionId"] }).definitionId,
      );
    } catch {
      // (a dangling template: its label is "node")
    }
    return kebab(named ?? type);
  }

  /** An instance position as text: the instance's code name, then its nested instances and node. */
  private addressRef(
    ownerId: string,
    address: { instances: readonly string[]; templatePath: readonly string[] },
  ): string {
    const head = this.nodeNames.get(address.instances[0] ?? ownerId) ?? "node";
    return [
      head,
      ...address.instances.slice(1).map((id) => this.templateLabel(id)),
      ...(address.templatePath.length > 1
        ? [this.templateLabel(address.templatePath.at(-1)!)]
        : []),
    ].join("/");
  }

  /** A Do target that is not this page's node, as text (unique within the page's code). */
  private targetRef(target: Record<string, unknown>): string | null {
    if ("unset" in target) return null;
    let text: string;
    if ("address" in target) {
      const address = target.address as {
        instances: readonly string[];
        templatePath: readonly string[];
      };
      text = this.addressRef(address.instances[0] ?? "", address);
    } else if ("local" in target) {
      const local = target.local as {
        instances: readonly string[];
        templatePath: readonly string[];
      };
      text = `local:${[
        ...local.instances.map((id) => this.templateLabel(id)),
        this.templateLabel(local.templatePath.at(-1) ?? ""),
      ].join("/")}`;
    } else {
      const node = this.doc.node(String(target.nodeId));
      const page = this.doc.project.pageIds
        .map((id) => this.doc.get(id))
        .find(
          (entry): entry is PageEntry =>
            entry?.kind === "page" &&
            this.pageHolds(entry, String(target.nodeId)),
        );
      text = `${page?.route ?? "?"}#${kebab(node?.name ?? (node ? this.doc.typeOf(node) : "node"))}`;
    }
    let ref = text;
    for (
      let index = 2;
      ref in this.targetRefs &&
      JSON.stringify(this.targetRefs[ref]) !== JSON.stringify(target);
      index += 1
    )
      ref = `${text}~${index}`;
    this.targetRefs[ref] = target;
    return ref;
  }

  private pageHolds(page: PageEntry, id: string): boolean {
    const visit = (nodeId: string): boolean => {
      if (nodeId === id) return true;
      return (this.doc.node(nodeId)?.children ?? []).some(visit);
    };
    return page.children.some(visit);
  }

  /** ADR-296 E13 — a Do the code cannot write: `keep('<token>')` (read back as the document holds it). */
  private keepDo(
    out: CodeWriter,
    action: InteractionAction,
    why: string,
  ): void {
    this.import(CODE_VIEW_HELPERS_MODULE, "keep");
    const token = `do-${Object.keys(this.kept).length + 1}`;
    this.kept[token] = action;
    out.line(`// composition: ${why} — kept as the document holds it`);
    out.line(`keep(${literal(token)});`);
  }

  /**
   * ADR-339 Decision 5 · 8 — a detail page with no Title of its own is titled by the item it shows
   * (as the head hook reads it). Undefined on a component's file.
   */
  private get itemTitle(): CatalogPageItem | undefined {
    return this.page?.kind === "page" && !this.page.meta?.title
      ? catalogPageRecordOf(this.doc.input.reader as never, this.page.id)
      : undefined;
  }

  /** ADR-343 — whether a view's conditions read a value of the given reference (`!params.` · `!row.`). */
  private queryReads(query: ViewQuery, prefix: string): boolean {
    const reads = (value: unknown): boolean =>
      typeof value === "string"
        ? value.startsWith(prefix)
        : Array.isArray(value) && value.some(reads);
    const visit = (item: ViewCondition | ViewConditionGroup): boolean =>
      "items" in item
        ? item.items.some(visit)
        : reads(item.value) || reads(item.enabled);
    return visit(query.where);
  }

  private readsParams(): boolean {
    if (this.itemTitle) return true;
    for (const view of this.views.values()) {
      const query =
        "viewId" in view.owner
          ? this.doc.view(view.owner.viewId)
          : this.doc.node(view.owner.nodeId)?.binding?.view;
      if (query && this.queryReads(query, "!params.")) return true;
    }
    const reads = (value: unknown) =>
      typeof value === "string" && /\{\{\s*params\./.test(value);
    return this.nodes.some(
      (node) =>
        reads(node.binding?.key) ||
        Object.values(node.props).some(
          (write) => write.kind === "set" && reads(write.value),
        ),
    );
  }

  private isSortVariable(entry: StateVariableEntry): boolean {
    const isSort = (query: ViewQuery | undefined) =>
      !!query?.sort?.some(
        (sort) => "variableId" in sort && sort.variableId === entry.id,
      );
    return (
      this.nodes.some((node) => isSort(node.binding?.view)) ||
      [...this.views.values()].some((view) =>
        "viewId" in view.owner
          ? isSort(this.doc.view(view.owner.viewId))
          : false,
      )
    );
  }

  private initialValue(variable: VariableCode): string {
    const { entry } = variable;
    if (variable.selection) {
      const keys = Array.isArray(entry.defaultValue) ? entry.defaultValue : [];
      return keys.length ? `new Set(${literal(keys)})` : "new Set()";
    }
    if (entry.valueType === "object" || entry.valueType === "array") {
      // (A structured variable starts empty — a sort sorts nothing until a column is picked —
      //   or with its JSON default as a literal, 2026-10-29.)
      if (this.isSortVariable(entry)) return "";
      return entry.defaultValue === "" || entry.defaultValue === null
        ? "null"
        : literal(entry.defaultValue);
    }
    if (entry.valueType === "date")
      return this.dateExpression(entry.defaultValue) ?? "null";
    return literal(entry.defaultValue);
  }

  /**
   * RAC's date value for an ISO text — `parseDate('2026-10-29')` · `parseTime('10:00')` … (a date
   * variable's start, ADR-309 a date prop's literal); none for a text that reads as no date.
   */
  private dateExpression(value: unknown): string | undefined {
    const parsed =
      typeof value === "string" ? parseDateValue(value) : undefined;
    if (!parsed) return undefined;
    // (An instant written with `Z` · an offset is read in UTC — `parseZonedDateTime` takes only
    //   the bracketed zone form, review 2026-10-29.)
    if (parsed.kind === "zoned" && !String(value).includes("[")) {
      this.import("@internationalized/date", "parseAbsolute");
      return `parseAbsolute(${literal(value)}, 'UTC')`;
    }
    const fn = DATE_PARSE_FN[parsed.kind];
    this.import("@internationalized/date", fn);
    return `${fn}(${literal(value)})`;
  }

  /**
   * ADR-309 Decision 6 — a date family prop as RAC takes it: a date (`value={parseDate('…')}`), a
   * range (`{{start: parseDate('…'), end: parseDate('…')}}`), a Calendar's dates (`{[parseDate('…')]}`).
   * A text that reads as no date stays the text it is (`propCode`).
   */
  private datePropCode(value: unknown): string | undefined {
    if (Array.isArray(value)) {
      const dates = value.map((date) => this.dateExpression(date));
      return dates.every(Boolean) ? `{[${dates.join(", ")}]}` : undefined;
    }
    if (value && typeof value === "object" && !("kind" in value)) {
      const { start, end } = value as { start?: unknown; end?: unknown };
      const from = this.dateExpression(start);
      const to = this.dateExpression(end);
      return from && to ? `{{start: ${from}, end: ${to}}}` : undefined;
    }
    const date = this.dateExpression(value);
    return date ? `{${date}}` : undefined;
  }

  /* ── collections ── */

  private writeCollections(out: CodeWriter): void {
    for (const code of this.orderedRowSources()) {
      const file = `./data/${identifier(code.collection?.name ?? code.name, "rows")}`;
      const key = resolveField(code.collection?.schema, "id")?.key ?? "id";
      const fields = this.writeComputedFields(out, code);
      const derivedFields = this.writeDerivedFields(out, code, fields);
      const computed = (rows: string) => {
        // (reference → rollup · limit → formula, as the Builder reads a row.)
        let mapped = derivedFields
          ? this.derivedReadsRows.has(derivedFields)
            ? `${rows}.map((item, _, all) => derived(item, ${derivedFields}, all))`
            : `${rows}.map(item => derived(item, ${derivedFields}))`
          : rows;
        if (fields) mapped = `${mapped}.map(item => computed(item, ${fields}))`;
        return mapped;
      };
      if (code.hook === "rows") {
        if (!fields && !derivedFields) {
          this.dataImports.push(`import ${code.name} from '${file}';`);
          continue;
        }
        const data = `${code.name}Data`;
        this.dataImports.push(`import ${data} from '${file}';`);
        out.anchorLine(`let ${code.name} = ${computed(data)};`, {
          kind: "derived",
          key: `rows:${code.id}`,
        });
        continue;
      }
      const derived = {
        kind: "derived",
        key: `collection:${code.id}`,
      } as const;
      if (code.hook === "list") {
        const initial = `${code.name}Data`;
        this.dataImports.push(`import ${initial} from '${file}';`);
        const hook = code.tree ? "useTreeData" : "useListData";
        this.import(`react-aria-components/${hook}`, hook);
        const from = out.length;
        out.line(`let ${code.name} = ${hook}({`);
        out.in().line(`initialItems: ${computed(initial)},`);
        if (code.tree)
          out
            .line(`getKey: item => item.${key},`)
            .line(`getChildren: item => item.${code.tree} ?? []`);
        else out.line(`getKey: item => item.${key}`);
        out.out();
        out.line("});").anchor(from, derived);
        // (Its named selection reads the list's own — `removeSelectedItems` clears it.)
        for (const variable of this.variables.values())
          if (variable.fromList === code.name)
            out.anchorLine(
              `let {selectedKeys: ${variable.name}, setSelectedKeys: ${variable.setter}} = ${code.name};`,
              { kind: "variable", variableId: variable.entry.id },
            );
        continue;
      }
      const endpoint = code.collection?.endpoint;
      const url = endpoint?.url ?? "";
      const served = this.served.get(code.id);
      this.import("react-aria-components/useAsyncList", "useAsyncList");
      const from = out.length;
      out.line(`let ${code.name} = useAsyncList({`);
      out.in().line("async load({signal, cursor}) {").in();
      if (served) this.writeRequest(out, served, url);
      else {
        if (this.multiView.has(code.id))
          out.line(
            `// Lists read different views of ${code.name}: none goes in the request — each filters the loaded items.`,
          );
        out.line(
          `let res = await fetch(cursor || ${literal(url)}${endpoint?.method && endpoint.method.toUpperCase() !== "GET" ? `, {signal, method: ${literal(endpoint.method)}}` : ", {signal}"});`,
        );
      }
      // (The response's items · next cursor — the endpoint's response mapping.)
      const read = (path: string | undefined) =>
        path
          ? path.split(".").reduce((code, key) => member(code, key), "json")
          : "json";
      out.line("let json = await res.json();");
      out.line(
        `return {items: ${computed(read(endpoint?.dataPath))}${endpoint?.cursorPath ? `, cursor: ${read(endpoint.cursorPath)}` : ""}};`,
      );
      out.out().line("}").out();
      out.line("});").anchor(from, derived);
      if (served) {
        const dependencies = this.servedDependencies(served);
        if (dependencies.length) {
          this.import("react", "useEffect");
          out.anchorLine(
            `useEffect(() => { ${code.name}.reload(); }, [${dependencies.join(", ")}]);`,
            { kind: "derived", key: `effect:${code.id}` },
          );
        }
      }
    }
  }

  /**
   * ADR-291 Decision 9 — a collection's computed columns as a field definition block the rows
   * are mapped through: `let <rows>Fields = {<key>: {type, formula}}` (the formula shown over
   * field keys — `names.ts`; `type` is the column's result type) and, once, the json-formula
   * helpers. Returns the block's name; undefined when the collection has no computed column.
   */
  private writeComputedFields(
    out: CodeWriter,
    code: CollectionCode,
  ): string | undefined {
    // (The document's definition when the reader holds it — ADR-286: the data is the document's,
    //   and an edit of the block regenerates from the staged document.)
    const entry = this.doc.get(code.id);
    const schema: CodeViewCollection["schema"] =
      entry?.kind === "collection"
        ? entry.schema.map((field) => ({
            ...(field.id ? { id: field.id } : {}),
            key: field.key,
            ...(field.type ? { type: field.type } : {}),
            ...(field.formula ? { formula: field.formula } : {}),
          }))
        : (code.collection?.schema ?? []);
    const computed = schema.filter(hasFormula);
    if (!computed.length) return undefined;
    if (!this.formulaHelpers) {
      this.formulaHelpers = true;
      this.dataImports.unshift(
        "import JsonFormula from '@adobe/json-formula';",
      );
      out.anchorLine("let formula = new JsonFormula();", {
        kind: "derived",
        key: "formula",
      });
      out.anchorLine(
        "let computed = (item, fields) => ({...item, ...Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, formula.search(field.formula, item)]))});",
        { kind: "derived", key: "computed" },
      );
    }
    // (Shown over keys when the engine is loaded — the panel reads again once it is; until then
    //   the stored form.)
    const engine = formulaEngineSync();
    if (!engine) void loadFormulaEngine();
    const shown = (stored: string) => formulaShown(engine, stored, schema);
    const name = `${code.name}Fields`;
    out.start();
    const from = out.length;
    out.write(`let ${name} = {`).end();
    out.in();
    for (const field of computed)
      out.line(
        `${property(field.key)}: {type: ${literal(field.type ?? "string")}, formula: ${literal(shown(field.formula!))}},`,
      );
    out.out();
    out.write("  ".repeat(out.depth)).write("};");
    out.anchor(from, { kind: "fields", collectionId: code.id }).end();
    return name;
  }

  /** The nodes of every page bound to a collection (the session reads them all). */
  private boundNodes(collectionId: string): NodeEntry[] {
    const out: NodeEntry[] = [];
    const visit = (id: string) => {
      const node = this.doc.node(id);
      if (!node) return;
      if (node.binding?.collectionId === collectionId) out.push(node);
      node.children.forEach(visit);
    };
    for (const pageId of this.doc.project.pageIds) {
      const page = this.doc.get(pageId);
      if (page?.kind === "page") page.children.forEach(visit);
    }
    return out;
  }

  /** A binding's view chain, sources first (`key` = the views map key). */
  private chainOf(
    node: NodeEntry,
  ): { key: string; query: ViewQuery }[] | undefined {
    const binding = node.binding;
    if (!binding) return undefined;
    if (binding.view) return [{ key: node.id, query: binding.view }];
    const chain: { key: string; query: ViewQuery }[] = [];
    let id: string | undefined = binding.viewId;
    while (id) {
      const view = this.doc.view(id);
      if (!view) return undefined;
      chain.unshift({ key: view.id, query: view });
      id = "viewId" in view.source ? view.source.viewId : undefined;
    }
    return chain.length ? chain : undefined;
  }

  /**
   * The session's `serverView` per endpoint collection: its query format names a request, and the
   * bindings of the collection read one view (by its definition — a count of it is the same
   * request) without grouping.
   */
  private collectServed(): void {
    const countOnly = (query: ViewQuery) =>
      !query.where.items.length &&
      !query.groupBy &&
      !query.sort?.length &&
      !!query.aggregates?.length &&
      query.aggregates.every(
        (aggregate) => aggregate.fn === "count" || aggregate.fn === "applied",
      );
    for (const code of this.rowSources.values()) {
      const endpoint = code.collection?.endpoint;
      const format = endpoint?.querySerialization;
      if (code.hook !== "async" || !format || format.kind === "none") continue;
      const chains = new Map<string, { key: string; query: ViewQuery }[]>();
      for (const node of this.boundNodes(code.id)) {
        const chain = this.chainOf(node);
        if (!chain) continue;
        let end = chain.length;
        while (end > 1 && countOnly(chain[end - 1]!.query)) end -= 1;
        const base = chain.slice(0, end);
        chains.set(JSON.stringify(base.map((item) => item.query)), base);
      }
      if (chains.size > 1) this.multiView.add(code.id);
      if (chains.size !== 1) continue;
      const [chain] = [...chains.values()];
      if (chain!.some((item) => item.query.groupBy || item.query.aggregates))
        continue;
      const method = (endpoint!.method ?? "GET").toUpperCase();
      const limits = viewQueryLimits(
        format,
        {
          queries: chain!.map((item) => item.query),
          schema: viewRunSchema(code.collection?.schema),
          periods: code.collection?.periods,
        },
        method,
      );
      // A local-only view must keep its filter over the derived items.
      if (
        limits.some(
          (warning) => warning.code === "COMPUTED" || warning.code === "PERIOD",
        )
      )
        continue;
      this.served.set(code.id, { format, method, chain: chain!, limits });
    }
  }

  /** The view a served collection's request carries: parameters (`suffix`) or a JSON body. */
  private writeRequest(out: CodeWriter, served: ServedView, url: string): void {
    const queries = served.chain.map((item) => item.query);
    const notSent = new Map<string, SerializationWarningCode>();
    for (const warning of served.limits)
      if (warning.conditionId) notSent.set(warning.conditionId, warning.code);
    const owner = served.chain.at(-1)!;
    const view = this.views.get(owner.key)!;
    const init =
      served.method === "GET"
        ? "{signal}"
        : `{signal, method: ${literal(served.method)}}`;
    const last = queries.at(-1)!;
    if (served.format.kind === "suffix") {
      out.line(`let url = new URL(${literal(url)});`);
      const suffixes = served.format.suffixes ?? DEFAULT_QUERY_SUFFIXES;
      const visit = (item: ViewCondition | ViewConditionGroup) => {
        const reason = notSent.get(item.id);
        if (reason) {
          out.line(
            `// Not in the request (${NOT_SENT[reason]}) — and not filtered here.`,
          );
          return;
        }
        if ("items" in item) item.items.forEach(visit);
        else
          this.writeParam(out, item, view, suffixes, served.format.listStyle);
      };
      for (const query of queries) visit(query.where);
      this.writeSortParams(out, last, view, served.format);
      out.line(`let res = await fetch(cursor || url, ${init});`);
      return;
    }
    if (served.method === "GET" || served.method === "HEAD") {
      out.line(
        "// A GET request carries no body: the view is not sent — and not filtered here.",
      );
      out.line(`let res = await fetch(cursor || ${literal(url)}, ${init});`);
      return;
    }
    const group = (item: ViewConditionGroup): string =>
      `{op: ${literal(item.op)}, items: [${item.items
        .map((child) =>
          "items" in child ? group(child) : this.bodyCondition(child, view),
        )
        .filter(Boolean)
        .join(", ")}].filter(Boolean)}`;
    const wheres = queries.map((query) => group(query.where));
    out.line(
      `let where = ${wheres.length === 1 ? wheres[0] : `{op: 'and', items: [${wheres.join(", ")}]}`};`,
    );
    const sort = this.sortCode(last, view);
    out.line(
      `let res = await fetch(cursor || ${literal(url)}, {signal, method: ${literal(served.method)}, headers: {'Content-Type': 'application/json'}, body: JSON.stringify({where${sort ? `, sort: ${sort.when ? `${sort.when} && ` : ""}{field: ${sort.field}, direction: ${sort.direction}}` : ""}})});`,
    );
  }

  /** A condition's guard: its 적용 variable and its skip value (`gender !== 'all'`). */
  private guardOf(
    condition: ViewCondition,
    value: { code: string; variable?: VariableCode },
  ): string | undefined {
    const parts: string[] = [];
    if (
      typeof condition.enabled === "string" &&
      condition.enabled.startsWith("!var.")
    )
      parts.push(this.conditionValue(condition.enabled).code);
    const skip = this.skipOf(condition, value);
    if (skip.length === 1 && / === /.test(skip[0]!))
      parts.push(skip[0]!.replace(" === ", " !== "));
    else if (skip.length) parts.push(`!(${skip.join(" || ")})`);
    else if (
      value.variable &&
      ["contains", "startsWith", "endsWith"].includes(condition.op)
    )
      parts.push(`${value.code} !== ''`);
    return parts.length ? parts.join(" && ") : undefined;
  }

  /** One condition as request parameters (`url.searchParams.append('gender', String(gender))`). */
  private writeParam(
    out: CodeWriter,
    condition: ViewCondition,
    view: ViewCode,
    suffixes: Readonly<Partial<Record<ViewComparison, string>>>,
    listStyle?: "repeat" | "comma",
  ): void {
    if (condition.enabled === false) return;
    const key = this.pathKey(view.collectionId, condition.fields[0]!);
    const value = this.conditionValue(condition.value);
    const guard = this.guardOf(condition, value);
    const lead = guard ? `if (${guard}) ` : "";
    const anchor = {
      kind: "condition",
      owner: view.owner,
      conditionId: condition.id,
    } as const;
    const text = (code: string) =>
      /^'.*'$|^-?\d/.test(code) ? code : `String(${code})`;
    if (condition.op === "between") {
      const cells = Array.isArray(condition.value) ? condition.value : [];
      [suffixes.gte, suffixes.lte].forEach((suffix, index) => {
        const cell = this.conditionValue(cells[index]);
        out.anchorLine(
          `${lead}url.searchParams.append(${literal(`${key}${suffix}`)}, ${text(cell.code)});`,
          anchor,
        );
      });
      return;
    }
    const suffix = suffixes[condition.op] ?? "";
    if (condition.op === "oneOf" && listStyle === "comma") {
      // (ADR-342 — one parameter holding the list: `status=A,B`.)
      out.anchorLine(
        `${lead}url.searchParams.append(${literal(`${key}${suffix}`)}, Array.from(${value.code}, String).join(','));`,
        anchor,
      );
      return;
    }
    if (condition.op === "oneOf" || Array.isArray(condition.value)) {
      out.anchorLine(
        `${lead}for (let x of ${value.code}) url.searchParams.append(${literal(`${key}${suffix}`)}, String(x));`,
        anchor,
      );
      return;
    }
    out.start();
    const from = out.length;
    out.write(`${lead}url.searchParams.append(`);
    out.slot(`${literal(`${key}${suffix}`)}, ${text(value.code)}`, {
      kind: "condition",
      owner: view.owner,
      conditionId: condition.id,
      collectionId: view.collectionId,
      suffixes,
    });
    out.write(");").anchor(from, anchor).end();
  }

  /** The view's sort as parameters (`_sort` · `_order`); a literal sort's field is a position. */
  private writeSortParams(
    out: CodeWriter,
    query: ViewQuery,
    view: ViewCode,
    format: EndpointQuerySerialization,
  ): void {
    // (ADR-315 Phase 2 — the code names the first sort entry: no authoring surface writes more.)
    const sort = query.sort?.[0];
    if (!sort) return;
    // (ADR-342 — the endpoint's sort style: `none` sends no sort; `joined` is Spring `Pageable`'s
    //  `sort=field,dir` once per sort.)
    const style = format.sortStyle ?? "pair";
    if (style === "none") {
      out.line(
        "// This endpoint takes no sort parameter — the rows are sorted here.",
      );
      return;
    }
    const sortParam = literal(
      format.sortParam ?? (style === "joined" ? "sort" : "_sort"),
    );
    const orderParam = literal(format.orderParam ?? "_order");
    if (style === "joined") {
      if ("variableId" in sort) {
        const variable = this.variables.get(sort.variableId);
        if (!variable) return;
        out.line(`if (${variable.name}) {`).in();
        out.line(
          `url.searchParams.append(${sortParam}, \`\${${variable.name}.column},\${${variable.name}.direction === 'descending' ? 'desc' : 'asc'}\`);`,
        );
        out.out().line("}");
        return;
      }
      const joinedKey = this.pathKey(view.collectionId, sort.field);
      out.start().write(`url.searchParams.append(${sortParam}, '`);
      out.slot(joinedKey, {
        kind: "sortField",
        owner: view.owner,
        collectionId: view.collectionId,
      });
      out
        .write(`,${sort.direction === "descending" ? "desc" : "asc"}');`)
        .end();
      return;
    }
    if ("variableId" in sort) {
      const variable = this.variables.get(sort.variableId);
      if (!variable) return;
      out.line(`if (${variable.name}) {`).in();
      out.line(
        `url.searchParams.set(${sortParam}, String(${variable.name}.column));`,
      );
      out.line(
        `url.searchParams.set(${orderParam}, ${variable.name}.direction === 'descending' ? 'desc' : 'asc');`,
      );
      out.out().line("}");
      return;
    }
    const key = this.pathKey(view.collectionId, sort.field);
    out.start().write(`url.searchParams.set(${sortParam}, '`);
    out.slot(key, {
      kind: "sortField",
      owner: view.owner,
      collectionId: view.collectionId,
    });
    out.write("');").end();
    out.line(
      `url.searchParams.set(${orderParam}, ${literal(sort.direction === "descending" ? "desc" : "asc")});`,
    );
  }

  /** A body format's sort (the field and direction as code). */
  private sortCode(
    query: ViewQuery,
    view: ViewCode,
  ): { field: string; direction: string; when?: string } | undefined {
    // (ADR-315 Phase 2 — the code names the first sort entry: no authoring surface writes more.)
    const sort = query.sort?.[0];
    if (!sort) return undefined;
    if ("variableId" in sort) {
      const variable = this.variables.get(sort.variableId);
      return variable
        ? {
            field: `${variable.name}.column`,
            direction: `${variable.name}.direction`,
            when: variable.name,
          }
        : undefined;
    }
    return {
      field: literal(this.pathKey(view.collectionId, sort.field)),
      direction: literal(sort.direction),
    };
  }

  /** A body format's condition (`guard && {fields, op, value}`). */
  private bodyCondition(condition: ViewCondition, view: ViewCode): string {
    if (condition.enabled === false) return "";
    const value = this.conditionValue(condition.value);
    const fields = condition.fields.map((path) =>
      literal(this.pathKey(view.collectionId, path)),
    );
    const object = `{fields: [${fields.join(", ")}], op: ${literal(condition.op)}${
      condition.op === "exists" || condition.op === "notExists"
        ? ""
        : `, value: ${value.variable?.selection ? `[...${value.code}]` : value.code}`
    }}`;
    const guard = this.guardOf(condition, value);
    return guard ? `${guard} && ${object}` : object;
  }

  /** The variables a served view reads (its conditions' values · 적용 flags · its sort). */
  private servedDependencies(served: ServedView): string[] {
    const names: string[] = [];
    const add = (ref: unknown) => {
      if (typeof ref !== "string" || !ref.startsWith("!var.")) return;
      const variable = this.variables.get(ref.slice(5).split(".")[0]!);
      if (variable && !names.includes(variable.name)) names.push(variable.name);
    };
    const visit = (item: ViewCondition | ViewConditionGroup) => {
      if ("items" in item) item.items.forEach(visit);
      else {
        add(item.enabled);
        if (Array.isArray(item.value)) item.value.forEach(add);
        else add(item.value);
      }
    };
    for (const { query } of served.chain) {
      visit(query.where);
      for (const sort of query.sort ?? [])
        if ("variableId" in sort) add(`!var.${sort.variableId}`);
    }
    return names;
  }

  /** The rows a collection's code gives (`users.items` · `users`). */
  private rowsOf(collectionId: string): string {
    const code = this.rowSources.get(collectionId);
    if (!code) return "[]";
    return code.hook === "rows" ? code.name : `${code.name}.items`;
  }

  /* ── views ── */

  private writeViews(out: CodeWriter): void {
    const written = new Set<string>();
    const write = (key: string) => {
      if (written.has(key)) return;
      written.add(key);
      const code = this.views.get(key)!;
      let query: ViewQuery;
      let source: string;
      if ("viewId" in code.owner) {
        const view = this.doc.view(code.owner.viewId)!;
        query = view;
        if ("viewId" in view.source) {
          write(view.source.viewId);
          const from = this.views.get(view.source.viewId)!;
          source = from.byRow ? `${from.name}(row)` : from.name;
        } else source = this.rowsOf(view.source.collectionId);
      } else {
        query = this.doc.node(code.owner.nodeId)!.binding!.view!;
        source = this.rowsOf(code.collectionId);
      }
      const from = out.length;
      this.writeView(out, code, query, source, key);
      out.anchor(from, { kind: "view", owner: code.owner });
    };
    for (const key of this.views.keys()) write(key);
  }

  private writeView(
    out: CodeWriter,
    code: ViewCode,
    query: ViewQuery,
    source: string,
    viewKey: string,
  ): void {
    // (A view the endpoint's request carries: the server answered it — the loaded items are it.)
    const servedView = this.served.get(code.collectionId);
    if (servedView?.chain.some((item) => item.key === viewKey)) {
      out.line(`let ${code.name} = ${source};`);
      return;
    }
    // (ADR-315 Phase 2 — the code names the first sort entry: no authoring surface writes more.)
    const sort = query.sort?.[0];
    let dir: string | undefined;
    if (sort && "variableId" in sort) {
      const variable = this.variables.get(sort.variableId);
      if (variable) {
        dir = this.names.take(`${variable.name}Dir`, "dir");
        out.line(
          `let ${dir} = ${variable.name}?.direction === 'descending' ? -1 : 1;`,
        );
      }
    }
    const grouped = !!query.groupBy?.length;
    if (!grouped && query.aggregates?.length && !query.where.items.length) {
      // (A count without grouping — 「결과 수 표시」 · 「적용 조건 수 표시」: one row, the key the
      // runtime gives a row without an id.)
      const fields = this.aggregateFields(code, query, source);
      out.line(`let ${code.name} = [{id: 'row-1', ${fields.join(", ")}}];`);
      return;
    }
    // (A grouping view: the filtered rows first, then `Map.groupBy` and the aggregates.)
    const filtered = grouped
      ? this.names.take(`${code.name}Rows`, "rows")
      : code.name;
    out
      .start()
      .write(`let ${filtered} = ${code.byRow ? "(row) => " : ""}${source}`);
    const terms = this.fragmentOfGroup(query.where, code, true);
    out.in();
    if (terms)
      out
        .end()
        .start()
        .write(".filter(item =>")
        .end()
        .in()
        .start()
        .append(terms)
        .write(")")
        .out();
    if (grouped) {
      out.write(";").end();
      out.out();
      this.writeGroup(out, code, query, filtered);
      out.in();
    }
    if (sort) {
      this.collator = true;
      out.end().start().write(".toSorted((a, b) => ");
      if ("variableId" in sort) {
        const variable = this.variables.get(sort.variableId);
        const column = variable ? `${variable.name}.column` : "'id'";
        const compare = `collator.compare(String(a[${column}]), String(b[${column}])) * ${dir ?? 1}`;
        out.write(
          variable ? `${variable.name} ? ${compare} : 0)` : `${compare})`,
        );
      } else {
        const key = this.pathKey(code.collectionId, sort.field);
        out.write("collator.compare(String(a.");
        out.slot(key, {
          kind: "sortField",
          owner: code.owner,
          collectionId: code.collectionId,
        });
        out.write(
          `), String(b.${key}))${sort.direction === "descending" ? " * -1" : ""})`,
        );
      }
    }
    out.write(";").end();
    out.out();
  }

  private writeGroup(
    out: CodeWriter,
    code: ViewCode,
    query: ViewQuery,
    rows: string,
  ): void {
    const key = this.pathKey(code.collectionId, query.groupBy![0]!);
    const read = this.fieldRead(code.collectionId, query.groupBy![0]!);
    const groups = this.names.take(`${code.name}Groups`, "groups");
    out.line(`let ${groups} = Map.groupBy(${rows}, item => ${read});`);
    const fields = this.aggregateFields(code, query, "rows");
    const value = identifier(key, "value");
    const entries =
      query.emptyGroups === "all"
        ? // (「모든 값」: every value the data has — 0 rows where none match.)
          `[...new Set(${this.rowsOf(code.collectionId)}.map(item => ${read}))].map(${value} => [${value}, ${groups}.get(${value}) ?? []])`
        : `[...${groups}]`;
    out
      .start()
      .write(
        `let ${code.name} = ${entries}.map(([${value}, rows]) => ({id: ${value}, ${property(key)}: ${value}${fields.length ? `, ${fields.join(", ")}` : ""}}))`,
      );
  }

  /** A view's aggregates over `rows` as object fields (`count: rows.length` …). */
  private aggregateFields(
    code: ViewCode,
    query: ViewQuery,
    rows: string,
  ): string[] {
    return (query.aggregates ?? []).map((aggregate) => {
      const value = this.aggregateValue(code, aggregate, rows);
      return `${property(aggregate.as)}: ${this.refusedOr(code, aggregate, rows, value)}`;
    });
  }

  /**
   * ADR-355 R20 — the run's rule in the code too: an aggregate its field refuses is `null`, one of a
   * paired unit only where its rows are of one.
   */
  private refusedOr(
    code: ViewCode,
    { fn, field: path }: ViewAggregate,
    rows: string,
    value: string,
  ): string {
    if (!path) return value;
    if (path.length > 1) return viewAggregateCrossed(fn) ? "null" : value;
    const schema = this.schemaOf(
      code.collectionId,
    ) as readonly FieldMeaningSource[];
    const id = path[0]!.replace(/^data:field:/, "");
    const field = schema.find((item) => item.id === id);
    if (fieldAggregateRefusal(field, fn)) return "null";
    if (!aggregateReadsUnit(field, schema, fn)) return value;
    const unit = unitFieldOf(field, schema)!.key;
    const own = this.pathKey(code.collectionId, path);
    return `(units => units.size === 1 && !units.has('') ? ${value} : null)(new Set(${rows}.filter(row => (row.${own} ?? '') !== '').map(row => row.${unit} ?? '')))`;
  }

  private aggregateValue(
    code: ViewCode,
    aggregate: ViewAggregate,
    rows: string,
  ): string {
    const field = aggregate.field
      ? this.pathKey(code.collectionId, aggregate.field)
      : "";
    switch (aggregate.fn) {
      case "count":
        return `${rows}.length`;
      case "sum":
        return `${rows}.reduce((sum, row) => sum + Number(row.${field} ?? 0), 0)`;
      case "mean":
        return `${rows}.reduce((sum, row) => sum + Number(row.${field} ?? 0), 0) / ${rows}.length`;
      case "min":
        return `${rows}.map(row => row.${field}).toSorted()[0]`;
      case "max":
        return `${rows}.map(row => row.${field}).toSorted().at(-1)`;
      // (ADR-315 사용자 결정 4 — TanStack's other built-ins, each one expression.)
      case "median":
        return `${rows}.map(row => Number(row.${field})).toSorted((a, b) => a - b)[${rows}.length >> 1]`;
      case "extent":
        return `[${rows}.map(row => row.${field}).toSorted()[0], ${rows}.map(row => row.${field}).toSorted().at(-1)]`;
      case "unique":
        return `[...new Set(${rows}.map(row => row.${field}))]`;
      case "uniqueCount":
        return `new Set(${rows}.map(row => row.${field})).size`;
      case "first":
        return `${rows}[0]?.${field}`;
      case "last":
        return `${rows}.at(-1)?.${field}`;
      case "applied":
        return `${this.appliedCode(code)}`;
      // (ADR-342 §4.3 — a request-only companion aggregate: the non-empty cells' count.)
      case "valueCount":
        return `${rows}.filter(row => row.${field} != null && row.${field} !== "").length`;
    }
  }

  /**
   * 「적용 조건 수」 — how many conditions of the source views apply, as code: each condition's
   * 「applies」 (its 적용 variable, not its skip value — an empty search does not count).
   */
  private appliedCode(code: ViewCode): string {
    const actives: string[] = [];
    let source =
      "viewId" in code.owner
        ? this.doc.view(code.owner.viewId)?.source
        : undefined;
    while (source && "viewId" in source) {
      const view = this.doc.view(source.viewId);
      if (!view) break;
      // (A nested group — 「또는 조건」 — is one condition: it applies when anything in it does.)
      const leaves = (group: ViewConditionGroup): string[] =>
        group.items.flatMap((item) =>
          "items" in item ? leaves(item) : (this.activeOf(item) ?? []),
        );
      const before = actives.length;
      for (const item of view.where.items) {
        const active =
          "items" in item ? [...new Set(leaves(item))] : this.activeOf(item);
        if (Array.isArray(active)) {
          if (active.length)
            actives.push(
              active.length > 1 ? `(${active.join(" || ")})` : active[0]!,
            );
        } else if (active) actives.push(active);
      }
      // (Root first: the source of a source is read before it.)
      actives.unshift(...actives.splice(before));
      source = view.source;
    }
    return actives.length
      ? `[${actives.join(", ")}].filter(Boolean).length`
      : "0";
  }

  /** Whether a condition applies, as code (undefined = never — `enabled: false`). */
  private activeOf(condition: ViewCondition): string | undefined {
    if (condition.enabled === false) return undefined;
    const value = this.conditionValue(condition.value);
    const parts: string[] = [];
    if (
      typeof condition.enabled === "string" &&
      condition.enabled.startsWith("!var.")
    )
      parts.push(this.conditionValue(condition.enabled).code);
    const skip = this.skipOf(condition, value);
    if (skip.length) parts.push(`!(${skip.join(" || ")})`);
    else if (
      value.variable &&
      ["contains", "startsWith", "endsWith"].includes(condition.op)
    )
      // (An empty search matches every row — it is not a filter.)
      parts.push(`${value.code} !== ''`);
    return parts.length ? parts.join(" && ") : "true";
  }

  /** A field path's key (`team.name` for a reference path). */
  private pathKey(collectionId: string, path: readonly string[]): string {
    const keys: string[] = [];
    let current = collectionId;
    for (const fieldId of path) {
      const key = this.doc.fieldKey(current, fieldId);
      keys.push(key);
      const field = resolveField(this.doc.collection(current)?.schema, key);
      const reference = fieldReferenceOf(field);
      if (reference) current = `${COLLECTION}${reference.collectionId}`;
    }
    return keys.join(".");
  }

  /**
   * A field path read from `item` (a reference path → `targetRow(rows, key, value)?.field` — ADR-347:
   * the one row holding that key, none when more than one does — the run's rule).
   */
  private fieldRead(
    collectionId: string,
    path: readonly string[],
    row = "item",
  ): string {
    let read = row;
    let current = collectionId;
    path.forEach((fieldId, index) => {
      const key = this.doc.fieldKey(current, fieldId);
      const field = resolveField(this.doc.collection(current)?.schema, key);
      const reference = fieldReferenceOf(field);
      read = member(read, key);
      if (reference && index < path.length - 1) {
        const target = `${COLLECTION}${reference.collectionId}`;
        if (!this.rowSources.has(target)) {
          const collection = this.doc.collection(target);
          const name = this.names.take(
            collection?.name ?? reference.collectionId,
            "rows",
          );
          this.rowSources.set(target, {
            id: target,
            collection,
            name,
            hook: "rows",
          });
          this.dataImports.push(
            `import ${name} from './data/${identifier(collection?.name ?? name, "rows")}';`,
          );
        }
        const rows = this.rowsOf(target);
        this.import(CODE_VIEW_HELPERS_MODULE, "targetRow");
        read = `targetRow(${rows}, ${literal(this.doc.fieldKey(target, reference.keyField))}, ${read})?`;
        current = target;
      }
    });
    return read.replace(/\?\.$/, "").replace(/\?$/, "");
  }

  /** A view's condition tree as `filter` terms; undefined = nothing filters. */
  private fragmentOfGroup(
    group: ViewConditionGroup,
    view: ViewCode,
    top: boolean,
  ): CodeWriter | undefined {
    const parts = group.items
      .map((item) =>
        "items" in item
          ? this.fragmentOfGroup(item, view, false)
          : this.fragmentOfCondition(item, view),
      )
      .filter((part): part is CodeWriter => !!part);
    if (!parts.length) return undefined;
    const out = new CodeWriter();
    const join = group.op === "and" ? " &&" : " ||";
    parts.forEach((part, index) => {
      if (index) {
        out.write(join);
        if (top) out.write("\n" + "      ");
        else out.write(" ");
      }
      out.append(part);
    });
    if (!top && parts.length > 1) {
      const wrapped = new CodeWriter();
      return wrapped.write("(").append(out).write(")");
    }
    return out;
  }

  /** The value a condition compares with, and whether it is a selection variable. */
  private conditionValue(value: unknown): {
    code: string;
    variable?: VariableCode;
    /** ADR-343 — the terms that skip the condition (an empty route · item value). */
    skip?: string[];
  } {
    // ADR-343 Phase 1 — a route's value (`params.id`) · the item around the list (`row.<key>`).
    if (typeof value === "string" && value.startsWith("!params.")) {
      const code = value
        .slice(8)
        .split(".")
        .reduce((read, key) => member(read, key), "params");
      return { code, skip: [`!${code}`] };
    }
    if (typeof value === "string" && value.startsWith("!row.")) {
      const [id, ...path] = value.slice(5).split(".");
      const code = [this.rowFieldKey(id!), ...path].reduce(
        (read, key) => member(read, key),
        "row",
      );
      return { code, skip: [`${code} == null`, `${code} === ''`] };
    }
    if (
      Array.isArray(value) &&
      value.some(
        (cell) =>
          typeof cell === "string" &&
          (cell.startsWith("!params.") || cell.startsWith("!row.")),
      )
    )
      return {
        code: `[${value.map((cell) => this.conditionValue(cell).code).join(", ")}]`,
      };
    if (typeof value === "string" && value.startsWith("!var.")) {
      const [id, ...path] = value.slice(5).split(".");
      const variable = this.variables.get(id!);
      if (variable)
        return {
          code: [variable.name, ...path].join("."),
          // (A part of a value that starts as `null` — nothing there skips, as the run does.)
          ...(path.length
            ? { skip: [`!${variable.name}?.${path.join("?.")}`] }
            : { variable }),
        };
      return { code: "undefined" };
    }
    // (A range's two ends — `between` a variable's `start` · `end`.)
    if (
      Array.isArray(value) &&
      value.length > 0 &&
      value.every(
        (cell) => typeof cell === "string" && cell.startsWith("!var."),
      )
    ) {
      const cells = value.map((cell) => this.conditionValue(cell));
      if (cells.every((cell) => cell.skip))
        return {
          code: `[${cells.map((cell) => cell.code).join(", ")}]`,
          skip: [cells.flatMap((cell) => cell.skip!).join(" && ")],
        };
    }
    if (Array.isArray(value)) return { code: literal(value) };
    return { code: literal(value) };
  }

  private fragmentOfCondition(
    condition: ViewCondition,
    view: ViewCode,
  ): CodeWriter | undefined {
    // 적용 여부: a literal false never applies; a variable · `true` wraps the term.
    if (condition.enabled === false) return undefined;
    const value = this.conditionValue(condition.value);
    const reads = (condition.period ? [] : condition.fields).map((path) => ({
      read: this.fieldRead(view.collectionId, path),
      list:
        resolveField(
          this.doc.collection(view.collectionId)?.schema,
          this.pathKey(view.collectionId, path),
        )?.type === "array",
    }));
    const termOf = (read: string, list: boolean) =>
      this.comparison(
        condition.op,
        read,
        value,
        list,
        condition.sensitivity,
        condition.unit,
      );
    const term = reads.map(({ read, list }) => termOf(read, list));
    const inner = condition.period
      ? this.periodTerm(condition, view.collectionId, value.code)
      : term.length > 1
        ? `(${term.join(" || ")})`
        : term[0]!;
    const out = new CodeWriter();
    const skip = this.skipOf(condition, value);
    const enabled =
      typeof condition.enabled === "string" &&
      condition.enabled.startsWith("!var.")
        ? this.conditionValue(condition.enabled).code
        : undefined;
    const prefix = [enabled ? `!${enabled}` : undefined, ...skip].filter(
      Boolean,
    );
    if (prefix.length) out.write(`(${prefix.join(" || ")} || `);
    out.slot(inner, {
      kind: "condition",
      owner: view.owner,
      conditionId: condition.id,
      collectionId: view.collectionId,
    });
    if (prefix.length) out.write(")");
    return out.anchor(0, {
      kind: "condition",
      owner: view.owner,
      conditionId: condition.id,
    });
  }

  /** The value that skips the condition, as `v === …` terms (useFilter: an empty search matches). */
  private skipOf(
    condition: ViewCondition,
    value: { code: string; variable?: VariableCode; skip?: string[] },
  ): string[] {
    if (value.skip && condition.op !== "exists" && condition.op !== "notExists")
      return value.skip;
    if (!value.variable) return [];
    const v = value.code;
    const skip = condition.skip ?? "empty";
    if (value.variable.selection)
      return skip === "empty"
        ? [`${v} === 'all'`, `${v}.size === 0`]
        : [`${v} === 'all'`, `${v}.has(${literal(skip)})`];
    if (skip !== "empty") return [`${v} === ${literal(skip)}`];
    // (A plain array — a Chart's chosen values — is empty by its length.)
    if (Array.isArray(value.variable.entry.defaultValue))
      return [`${v}.length === 0`];
    const text = ["contains", "startsWith", "endsWith"].includes(condition.op);
    if (text) return [];
    if (value.variable.entry.valueType === "boolean") return [];
    return [
      `${v} === ${value.variable.entry.valueType === "number" ? "null" : "''"}`,
    ];
  }

  /** A `useFilter` function (`contains` …); another sensitivity than `base` is its own hook. */
  private filterFn(
    op: "contains" | "startsWith" | "endsWith",
    sensitivity?: string,
  ): string {
    if (!sensitivity || sensitivity === "base") {
      this.filterFns.add(op);
      return op;
    }
    const name = `${op}${capital(sensitivity)}`;
    const fns = this.sensitiveFns.get(sensitivity) ?? new Map<string, string>();
    fns.set(op, name);
    this.sensitiveFns.set(sensitivity, fns);
    return name;
  }
  private readonly sensitiveFns = new Map<string, Map<string, string>>();

  /** One comparison of a row's cell (`read`) with the value. */
  private comparison(
    op: ViewComparison,
    read: string,
    value: { code: string; variable?: VariableCode },
    list: boolean,
    sensitivity?: string,
    unit?: string,
  ): string {
    const v = value.code;
    const textOp = (name: "contains" | "startsWith" | "endsWith") => {
      const fn = this.filterFn(name, sensitivity);
      return list
        ? `${read}.some(x => ${fn}(String(x), ${v}))`
        : `${fn}(String(${read}), ${v})`;
    };
    switch (op) {
      case "equals":
        return `${read} === ${v}`;
      case "notEquals":
        return `${read} !== ${v}`;
      case "contains":
      case "startsWith":
      case "endsWith":
        return textOp(op);
      case "notContains":
        return `!${textOp("contains")}`;
      case "notStartsWith":
        return `!${textOp("startsWith")}`;
      case "notEndsWith":
        return `!${textOp("endsWith")}`;
      case "oneOf":
        return value.variable?.selection
          ? `${v}.has(${read})`
          : `${v}.includes(${read})`;
      case "containsAny":
        return value.variable?.selection
          ? `${read}.some(x => ${v}.has(x))`
          : `${read}.some(x => ${v}.includes(x))`;
      case "containsAll":
        return `[...${v}].every(x => ${read}.includes(x))`;
      case "gte":
        return `${read} >= ${v}`;
      case "gt":
        return `${read} > ${v}`;
      case "lte":
        return `${read} <= ${v}`;
      case "lt":
        return `${read} < ${v}`;
      case "between":
        return `${read} >= ${v}[0] && ${read} <= ${v}[1]`;
      case "before":
        return `String(${read}).slice(0, 10) < String(${v})`;
      case "after":
        return `String(${read}).slice(0, 10) > String(${v})`;
      // (ADR-343 — a count of units back · ahead from today: the helper keeps the calendar's months.)
      case "withinLast":
      case "withinNext":
        this.import(CODE_VIEW_HELPERS_MODULE, op);
        return `${op}(${read}, ${v}, ${literal(unit ?? "day")})`;
      // (A period condition reads two fields — `fragmentOfCondition` leaves it to the document.)
      case "validAt":
      case "overlaps":
        return "true";
      case "exists":
        return `(${read} != null && ${read} !== '')`;
      case "notExists":
        return `(${read} == null || ${read} === '')`;
    }
  }

  /* ── ADR-343 — periods · rollups · limits ── */

  /** The key of a field (by its id) in whichever collection holds it — what `!row.<id>` reads. */
  private rowFieldKey(id: string): string {
    const bare = id.startsWith(FIELD) ? id.slice(FIELD.length) : id;
    for (const collection of this.doc.input.collections) {
      const field = resolveField(collection.schema, bare);
      if (field) return field.key;
    }
    return bare;
  }

  private fullCollectionId(id: string): string {
    return id.startsWith(COLLECTION) ? id : `${COLLECTION}${id}`;
  }

  /** A collection's fields: the document's definition when it holds one, else the data store's. */
  private schemaOf(collectionId: string): CodeViewCollection["schema"] {
    const entry = this.doc.get(collectionId);
    return entry?.kind === "collection"
      ? (entry.schema as CodeViewCollection["schema"])
      : (this.doc.collection(collectionId)?.schema ?? []);
  }

  private periodOf(collectionId: string, id: string | undefined) {
    const entry = this.doc.get(collectionId);
    const periods =
      entry?.kind === "collection" && entry.periods
        ? entry.periods
        : this.doc.collection(collectionId)?.periods;
    return periods?.find((period) => period.id === id);
  }

  /**
   * ADR-343 Decision 4 — a period condition: `validAt(start, end, {endIncluded, at})` · `overlaps(start,
   * end, [from, to], {endIncluded})` over the period's two fields (an empty value reads the helper's
   * own rule: now · an open end).
   */
  private periodTerm(
    condition: ViewCondition,
    collectionId: string,
    valueCode: string,
    row = "item",
  ): string {
    const period = this.periodOf(collectionId, condition.period);
    if (!period) return "true";
    const start = this.fieldRead(collectionId, [period.start], row);
    const end = this.fieldRead(collectionId, [period.end], row);
    const blank = (value: unknown) =>
      value === undefined || value === null || value === "";
    if (condition.op === "overlaps") {
      this.import(CODE_VIEW_HELPERS_MODULE, "overlaps");
      return `overlaps(${start}, ${end}, ${valueCode}${period.endIncluded ? ", {endIncluded: true}" : ""})`;
    }
    this.import(CODE_VIEW_HELPERS_MODULE, "validAt");
    const options = [
      period.endIncluded ? "endIncluded: true" : undefined,
      blank(condition.value) ? undefined : `at: ${valueCode}`,
    ].filter(Boolean);
    return `validAt(${start}, ${end}${options.length ? `, {${options.join(", ")}}` : ""})`;
  }

  /** The collections a collection's derived fields read: the rows a rollup gathers · a limit path's target. */
  private derivedDependencies(collectionId: string): string[] {
    const out: string[] = [];
    const schema = this.schemaOf(collectionId);
    for (const field of schema) {
      if (field.rollup)
        out.push(this.fullCollectionId(field.rollup.from.collectionId));
      for (const value of field.limit
        ? [
            field.limit.max,
            field.limit.min,
            field.limit.warn?.at,
            field.limit.action?.at,
          ]
        : [])
        if (Array.isArray(value) && value.length > 1) {
          const through = schema.find(
            (item) =>
              item.id === value[0]!.replace(/^data:field:/, "") ||
              item.key === value[0],
          );
          const reference = fieldReferenceOf(through);
          if (reference)
            out.push(this.fullCollectionId(reference.collectionId));
        }
    }
    return out;
  }

  /** A limit value: a number, or the row's field (a path of field ids — one reference step). */
  private limitValueCode(
    collectionId: string,
    value: unknown,
    row: string,
  ): string {
    return Array.isArray(value)
      ? this.fieldRead(collectionId, value as string[], row)
      : literal(value);
  }

  /** `{max, min, warn: {at, as}, action: {at, as}, direction}` as the code reads the row's limit. */
  private limitCode(
    collectionId: string,
    limit: CatalogFieldLimit,
    row: string,
    valueField?: CodeViewCollection["schema"][number],
  ): string {
    const value = (cell: unknown) =>
      this.limitValueCode(collectionId, cell, row);
    const step = (item: CatalogFieldLimit["warn"]) =>
      `{at: ${value(item!.at)}${item!.as === "percent" ? ", as: 'percent'" : ""}}`;
    const units =
      valueField && this.limitUnitsCode(collectionId, limit, row, valueField);
    const parts = [
      `max: ${value(limit.max)}`,
      limit.min !== undefined ? `min: ${value(limit.min)}` : undefined,
      limit.warn ? `warn: ${step(limit.warn)}` : undefined,
      limit.action ? `action: ${step(limit.action)}` : undefined,
      limit.direction === "down" ? "direction: 'down'" : undefined,
      units,
    ].filter(Boolean);
    return `{${parts.join(", ")}}`;
  }

  /**
   * ADR-347 Decision 6 — the units a limit compares (`units: {value, max, …}`): a fixed unit as text,
   * a paired one as the row's unit cell (through the reference for a target's field). Undefined =
   * the value declares no unit, or no compared step does (사용자 결정 4 — nothing to compare).
   */
  private limitUnitsCode(
    collectionId: string,
    limit: CatalogFieldLimit,
    row: string,
    valueField: CodeViewCollection["schema"][number],
  ): string | undefined {
    const schema = this.schemaOf(collectionId) as readonly FieldMeaningSource[];
    const of = (
      source: ReturnType<typeof fieldUnitSource>,
      read: (fieldId: string) => string,
    ) =>
      source.kind === "derived"
        ? this.rollupUnitCode(collectionId, source.key, row)
        : source.kind === "fixed"
          ? literal(source.unit)
          : source.kind === "paired" && source.field.id
            ? read(source.field.id)
            : undefined;
    const own = of(
      fieldUnitSource(valueField as FieldMeaningSource, schema),
      (id) => this.fieldRead(collectionId, [id], row),
    );
    if (!own) return undefined;
    const stepUnit = (at: unknown): string | undefined => {
      if (!Array.isArray(at)) return undefined;
      const path = at.map((id: string) => id.replace(/^data:field:/, ""));
      const first = schema.find((item) => item.id === path[0]);
      if (path.length === 1)
        return of(fieldUnitSource(first, schema), (id) =>
          this.fieldRead(collectionId, [id], row),
        );
      const reference = fieldReferenceOf(first);
      if (!reference) return undefined;
      const targetId = `${COLLECTION}${reference.collectionId}`;
      const targetSchema = this.schemaOf(
        targetId,
      ) as readonly FieldMeaningSource[];
      return of(
        fieldUnitSource(
          targetSchema.find((item) => item.id === path[1]),
          targetSchema,
        ),
        (id) => this.fieldRead(collectionId, [path[0]!, id], row),
      );
    };
    const compared = limitUnitSteps(limit)
      .map(([name, at]) => [name, stepUnit(at)] as const)
      .filter(([, unit]) => unit !== undefined);
    if (!compared.length) return undefined;
    return `units: {value: ${own}, ${compared.map(([name, unit]) => `${name}: ${unit}`).join(", ")}}`;
  }

  /** A Meter · ProgressBar whose `value` is a field with a limit: its bounds (and colour) from the limit. */
  private limitSpread(node: NodeEntry, type: string): string | undefined {
    if (!isLimitElementType(type)) return undefined;
    const write = node.props.value;
    const token = write?.kind === "set" ? limitTokenOf(write.value) : undefined;
    const frame = this.rowFrames.at(-1);
    if (!token || !frame?.collectionId) return undefined;
    const field = this.schemaOf(frame.collectionId).find((item) =>
      token.id !== undefined ? item.id === token.id : item.key === token.key,
    );
    if (!field?.limit) return undefined;
    const row = frame.row ?? "item";
    const helper = type === "Meter" ? "meterLimit" : "progressLimit";
    this.import(CODE_VIEW_HELPERS_MODULE, helper);
    return `{...${helper}(${member(row, field.key)}, ${this.limitCode(frame.collectionId, field.limit, row, field)})}`;
  }

  /** The rows a rollup gathers, as the code holds them. */
  private childRows(collectionId: string): string {
    const code = this.rowSources.get(this.fullCollectionId(collectionId));
    if (!code) return "[]";
    return code.hook === "rows" ? code.name : `${code.name}.items`;
  }

  /** A rollup's `where` tree over the child's fields (`child.<key>` — literal values). */
  private rollupTerms(
    group: ViewConditionGroup,
    collectionId: string,
  ): string | undefined {
    const terms = group.items
      .map((item) => {
        if ("items" in item) {
          const inner = this.rollupTerms(item, collectionId);
          return inner && item.items.length > 1 ? `(${inner})` : inner;
        }
        if (item.enabled === false) return undefined;
        const value = this.conditionValue(item.value);
        if (item.period)
          return this.periodTerm(item, collectionId, value.code, "child");
        const terms = item.fields.map((path) =>
          this.comparison(
            item.op,
            this.fieldRead(collectionId, path, "child"),
            value,
            false,
            item.sensitivity,
            item.unit,
          ),
        );
        return terms.length > 1 ? `(${terms.join(" || ")})` : terms[0];
      })
      .filter((term): term is string => !!term);
    return terms.length
      ? terms.join(group.op === "and" ? " && " : " || ")
      : undefined;
  }

  /** One rollup field as `item => <the rows it gathers, folded>`. */
  /** Use the same relation, period and condition as the numeric fold. */
  private rollupUnitCode(
    collectionId: string,
    key: string,
    row: string,
  ): string | undefined {
    const field = this.schemaOf(collectionId).find(
      (entry) => entry.key === key,
    );
    const rollup = field?.rollup;
    if (!field || !rollup?.field) return undefined;
    const childId = this.fullCollectionId(rollup.from.collectionId);
    const schema = this.schemaOf(childId);
    const input = schema.find(
      (entry) => entry.id === rollup.field!.replace(/^data:field:/, ""),
    );
    const source = fieldUnitSource(
      input as FieldMeaningSource | undefined,
      schema as readonly FieldMeaningSource[],
    );
    if (source.kind === "fixed") return literal(source.unit);
    if (source.kind !== "paired" || !input) return undefined;
    const gathered = this.rollupCode(collectionId, field, true);
    if (!gathered) return undefined;
    if ((rollup.fn === "first" || rollup.fn === "last") && source.field.id) {
      const selected = this.rollupFold(
        { ...rollup, field: source.field.id },
        childId,
        gathered,
        member("child", source.field.key),
      );
      return selected ? `(item => ${selected})(${row})` : undefined;
    }
    const unit = member("child", source.field.key);
    return `(item => (units => units.size === 1 && !units.has('') ? [...units][0] : null)(new Set(${gathered}.filter(child => (${member("child", input.key)} ?? '') !== '').map(child => String(${unit} ?? '').trim()))))(${row})`;
  }

  private rollupCode(
    collectionId: string,
    field: CodeViewCollection["schema"][number],
    rowsOnly = false,
  ): string | undefined {
    const rollup = field.rollup!;
    const childId = this.fullCollectionId(rollup.from.collectionId);
    const childSchema = this.schemaOf(childId);
    const reference = fieldReferenceOf(
      childSchema.find(
        (item) => item.id === rollup.from.field.replace(/^data:field:/, ""),
      ),
    );
    if (!reference) return undefined;
    const link = member("child", this.doc.fieldKey(childId, rollup.from.field));
    const parentKey = member(
      "item",
      this.doc.fieldKey(collectionId, reference.keyField),
    );
    const where = rollup.where && this.rollupTerms(rollup.where, childId);
    const terms = [
      `${link} === ${parentKey}`,
      where && rollup.where?.op === "or" ? `(${where})` : where,
      rollup.period
        ? (() => {
            const period = this.periodOf(childId, rollup.period);
            if (!period) return undefined;
            this.import(CODE_VIEW_HELPERS_MODULE, "validAt");
            const options = [
              ...(period.endIncluded ? ["endIncluded: true"] : []),
              ...(rollup.asOf
                ? [
                    `at: ${typeof rollup.asOf === "string" ? literal(rollup.asOf) : `${this.fieldRead(collectionId, [rollup.asOf.field], "item")} ?? "invalid-date"`}`,
                  ]
                : []),
            ];
            return `validAt(${this.fieldRead(childId, [period.start], "child")}, ${this.fieldRead(childId, [period.end], "child")}${options.length ? `, {${options.join(", ")}}` : ""})`;
          })()
        : undefined,
    ].filter(Boolean);
    const gathered = `${this.childRows(childId)}.filter(child => ${terms.join(" && ")})`;
    if (rowsOnly) return gathered;
    const input = rollup.field
      ? member("child", this.doc.fieldKey(childId, rollup.field))
      : undefined;
    // (ADR-341 Decision 1 — the Builder's rule: a fold the input field refuses is empty, a paired
    //  unit must be one among the gathered rows that carry a quantity.)
    const inputField = rollup.field
      ? (childSchema.find(
          (item) => item.id === rollup.field!.replace(/^data:field:/, ""),
        ) as FieldMeaningSource | undefined)
      : undefined;
    if (inputField && fieldAggregateRefusal(inputField, rollup.fn))
      return "null";
    const unitField =
      inputField &&
      fieldAggregateRefusal(inputField, rollup.fn, { state: "mixed" })
        ? unitFieldOf(inputField, childSchema as readonly FieldMeaningSource[])
        : undefined;
    const fold = this.rollupFold(
      rollup,
      childId,
      unitField ? "rows" : gathered,
      input,
    );
    if (!fold) return fold;
    // (ADR-347 Decision 2 — a parent key more than one of its collection's rows holds gathers no
    //  child: the run's rule, `keyHeldOnce`.)
    this.import(CODE_VIEW_HELPERS_MODULE, "keyHeldOnce");
    const once = `keyHeldOnce(all, ${literal(this.doc.fieldKey(collectionId, reference.keyField))}, ${parentKey})`;
    if (!unitField) return `${once} ? ${fold} : null`;
    const unit = member("child", unitField.key);
    return `${once} ? (rows => (units => units.size === 1 && !units.has('') ? ${fold} : null)(new Set(rows.filter(child => (${input} ?? '') !== '').map(child => ${unit} ?? ''))))(${gathered}) : null`;
  }

  /** A rollup's fold over its gathered rows (`rows` — the rows expression). */
  private rollupFold(
    rollup: CatalogFieldRollup,
    childId: string,
    rows: string,
    input: string | undefined,
  ): string | undefined {
    const childSchema = this.schemaOf(childId);
    const values = `${rows}.map(child => ${input})`;
    switch (rollup.fn) {
      case "count":
        return `${rows}.length`;
      case "sum":
        return `${rows}.reduce((sum, child) => sum + Number(${input} ?? 0), 0)`;
      case "mean":
      case "median":
        this.import(CODE_VIEW_HELPERS_MODULE, rollup.fn);
        return `${rollup.fn}(${values})`;
      case "min":
      case "max": {
        // (A choice field is ordered by its choices — a grade `over` is above `warn`, not by letters.)
        const choices = fieldOptionsOf(
          childSchema.find(
            (item) => item.id === rollup.field!.replace(/^data:field:/, ""),
          ),
        )?.options;
        let sorted: string;
        if (choices) {
          this.import(CODE_VIEW_HELPERS_MODULE, "byOrder");
          const allowed = literal(choices.map((choice) => choice.value));
          sorted = `filter(value => ${allowed}.includes(value)).toSorted(byOrder(${allowed}))`;
        } else {
          this.import(CODE_VIEW_HELPERS_MODULE, "compare");
          sorted = "toSorted(compare)";
        }
        return `${values}.${sorted}${rollup.fn === "min" ? "[0]" : ".at(-1)"} ?? null`;
      }
      case "uniqueCount":
        return `new Set(${values}).size`;
      case "first":
      case "last": {
        const order = rollup.orderBy
          ? (() => {
              this.import(CODE_VIEW_HELPERS_MODULE, "compare");
              const by = member(
                "%",
                this.doc.fieldKey(childId, rollup.orderBy.field),
              );
              const [a, b] =
                rollup.orderBy.direction === "descending"
                  ? ["b", "a"]
                  : ["a", "b"];
              return `.toSorted((a, b) => compare(${by.replace("%", a)}, ${by.replace("%", b)}))`;
            })()
          : "";
        return `${rows}${order}${rollup.fn === "first" ? "[0]" : ".at(-1)"}?.${this.doc.fieldKey(childId, rollup.field!)} ?? null`;
      }
    }
  }

  /**
   * ADR-343 — a collection's derived columns (related-rows aggregates · grade / remaining / usage of
   * a limit) as `let <rows>Derived = {<key>: item => …}`; the rows are mapped through it once, as
   * the computed columns are. Returns the block's name; undefined when there is none.
   */
  private writeDerivedFields(
    out: CodeWriter,
    code: CollectionCode,
    fields: string | undefined,
  ): string | undefined {
    const schema = this.schemaOf(code.id);
    // (The Builder's order: reference → rollup → limit → formula. The block's keys are read in order —
    //  a limit part sees the rollups before it; a formula value a limit reads is computed first.)
    const rollups: string[] = [];
    const parts: string[] = [];
    let readingRows = false;
    const formulaKeys = new Set(schema.filter(hasFormula).map((f) => f.key));
    for (const field of schema) {
      let expression: string | undefined;
      if (field.rollup) expression = this.rollupCode(code.id, field);
      else if (field.limitPart) {
        const value = schema.find(
          (item) => item.id === field.limitPart!.of.replace(/^data:field:/, ""),
        );
        if (value?.limit) {
          this.import(CODE_VIEW_HELPERS_MODULE, "limitOf");
          const row =
            fields && formulaKeys.has(value.key)
              ? `computed(item, ${fields})`
              : "item";
          expression = `limitOf(${member(row, value.key)}, ${this.limitCode(code.id, value.limit, "item", value)}).${field.limitPart.part}`;
        }
      }
      // (ADR-347 — a rollup reads the collection's rows (`all`): its key must be one row's. A refused
      //  fold is `null` — it reads nothing.)
      const readsRows = !!field.rollup && expression !== "null";
      if (expression)
        (field.rollup ? rollups : parts).push(
          `${property(field.key)}: ${readsRows ? "(item, all)" : "item"} => ${expression},`,
        );
      if (readsRows) readingRows = true;
    }
    const lines = [...rollups, ...parts];
    if (!lines.length) return undefined;
    this.import(CODE_VIEW_HELPERS_MODULE, "derived");
    const name = `${code.name}Derived`;
    if (readingRows) this.derivedReadsRows.add(name);
    const from = out.length;
    out.line(`let ${name} = {`);
    out.in();
    for (const line of lines) out.line(line);
    out.out();
    out.line("};").anchor(from, { kind: "derived", key: `derived:${code.id}` });
    return name;
  }

  /** The row sources with what they read first (a rollup's child before its parent). */
  private orderedRowSources(): CollectionCode[] {
    const ordered: CollectionCode[] = [];
    const seen = new Set<string>();
    const visit = (code: CollectionCode) => {
      if (seen.has(code.id)) return;
      seen.add(code.id);
      for (const dependency of this.derivedDependencies(code.id)) {
        const needed = this.rowSources.get(dependency);
        if (needed) visit(needed);
      }
      ordered.push(code);
    };
    for (const code of this.rowSources.values()) visit(code);
    return ordered;
  }

  /* ── value condition (a prop) ── */

  private propWhen(when: PropWhen): string {
    const [id, ...path] = when.subject.slice(5).split(".");
    const variable = this.variables.get(id!);
    if (!variable) return "false";
    const value = this.conditionValue(when.value);
    if (variable.selection) {
      const v = variable.name;
      if (path[0] === "size") {
        const op = this.comparison(when.op, `${v}.size`, value, false);
        return `${v} !== 'all' && ${op}`;
      }
      if (when.op === "notExists") return `${v} !== 'all' && ${v}.size === 0`;
      if (when.op === "exists") return `(${v} === 'all' || ${v}.size > 0)`;
    }
    const read = [variable.name, ...path].join(".");
    return this.comparison(when.op, read, value, false);
  }

  /* ── drag and drop ── */

  private dndNames = new Map<string, string>();
  /**
   * ADR-310 Phase 6 — the rows of the bound lists being written (nearest last): a repeated item
   * (`repeat`) inside is its rows' render function. `row` = the render function's item inside one.
   */
  private rowFrames: RowFrame[] = [];
  /** The repeated item written as its render function's body: its key prop reads the item. */
  private rowTemplate?: {
    nodeId: string;
    prop: string;
    code: string;
    mapped?: boolean;
  };

  private writeDragAndDrop(out: CodeWriter): void {
    // Lists whose rules drop, and lists whose items a drop rule writes (drag only).
    const writtenByDrop = new Set<string>();
    for (const rules of this.rules.values())
      for (const rule of rules)
        if (FOREIGN_DROPS.has(rule.trigger))
          for (const action of rule.actions)
            if ("collectionId" in action)
              writtenByDrop.add(action.collectionId);
    for (const node of this.nodes) {
      const rules = (this.rules.get(node.id) ?? []).filter((rule) =>
        DRAG_EVENTS.has(rule.trigger),
      );
      const bound = node.binding?.collectionId;
      // (Only a collection component drags — a Text reading the same data does not.)
      if (
        !this.itemType(this.doc.typeOf(node)) ||
        this.doc.typeOf(node) === "Select" ||
        this.doc.typeOf(node) === "ComboBox"
      )
        continue;
      const dragOnly = !rules.length && !!bound && writtenByDrop.has(bound);
      if (!rules.length && !dragOnly) continue;
      this.import("react-aria-components/useDragAndDrop", "useDragAndDrop");
      const type =
        this.rowSources.get(bound ?? "")?.name ?? this.nodeNames.get(node.id)!;
      const name = this.names.take(
        `${this.nodeNames.get(node.id)}DragAndDrop`,
        "dnd",
      );
      this.dndNames.set(node.id, name);
      const writes = new Set<string>();
      for (const rule of rules)
        if (FOREIGN_DROPS.has(rule.trigger))
          for (const action of rule.actions)
            if ("collectionId" in action) writes.add(action.collectionId);
      const ownWritten = !!bound && writtenByDrop.has(bound);
      const draggable =
        !bound ||
        ownWritten ||
        rules.some(
          (rule) =>
            rule.trigger === "onReorder" ||
            rule.trigger === "onMove" ||
            rule.trigger === "onDragEnd",
        ) ||
        !writes.size;
      // (As the Preview: the collections its drop rules write — its own too when it reorders; a
      //  list whose drop rules write nothing takes its own items.)
      const reorders = rules.some(
        (rule) => rule.trigger === "onReorder" || rule.trigger === "onMove",
      );
      const accepted = [
        ...new Set(
          (writes.size
            ? [...(reorders ? [bound] : []), ...writes]
            : [bound]
          ).filter(Boolean) as string[],
        ),
      ].map((id) => this.rowSources.get(id)?.name ?? id);
      const from = out.length;
      out.line(`let {dragAndDropHooks: ${name}} = useDragAndDrop({`);
      out.in();
      if (draggable)
        out.line(
          `getItems: keys => [...keys].map(key => ({${literal(type)}: String(key)})),`,
        );
      if (rules.length) {
        out.line(`acceptedDragTypes: [${accepted.map(literal).join(", ")}],`);
        out.line("getDropOperation: () => 'move',");
      }
      const byTrigger = new Map<string, InteractionEntry[]>();
      for (const rule of rules)
        byTrigger.set(rule.trigger, [
          ...(byTrigger.get(rule.trigger) ?? []),
          rule,
        ]);
      for (const [trigger, list] of byTrigger) {
        const foreign = FOREIGN_DROPS.has(trigger);
        out.start();
        if (foreign) out.write("async ");
        out.slot(trigger, {
          kind: "trigger",
          interactionIds: list.map((rule) => rule.id),
          ownerType: this.doc.typeOf(node),
        });
        out.write("(e) {").end().in();
        if (foreign) {
          this.import("react-aria-components/useDragAndDrop", "isTextDropItem");
          out.line(
            accepted.length === 1
              ? `let keys = await Promise.all(e.items.filter(isTextDropItem).map(item => item.getText(${literal(accepted[0])})));`
              : `let keys = await Promise.all(e.items.filter(isTextDropItem).map(item => item.getText([${accepted.map(literal).join(", ")}].find(type => item.types.has(type))!)));`,
          );
        }
        for (const rule of list)
          for (const action of rule.actions)
            this.writeAction(out, action, { node, trigger, fields: true });
        out.out().line("},");
      }
      out
        .out()
        .line("});")
        .anchor(from, { kind: "derived", key: `dnd:${node.id}` });
    }
  }

  /* ── actions ── */

  private eventValue(
    raw: unknown,
    context: { trigger: string; fields: boolean; args?: readonly string[] },
  ): string {
    if (typeof raw !== "string" || !raw.startsWith("!")) return literal(raw);
    if (raw.startsWith("!var.")) return this.conditionValue(raw).code;
    if (raw.startsWith("!event.")) {
      const [arg, ...path] = raw.slice(7).split(".");
      if (context.fields) {
        if (arg === "keys" && FOREIGN_DROPS.has(context.trigger))
          return ["keys", ...path].join(".");
        return ["e", arg, ...path].join(".");
      }
      const args = context.args ?? [];
      const name = arg === "value" ? (args[0] ?? "value") : arg!;
      return [identifier(name, "value"), ...path].join(".");
    }
    if (raw.startsWith("!item.")) {
      const [arg, ...path] = raw.slice(6).split(".");
      const keys = context.fields
        ? FOREIGN_DROPS.has(context.trigger)
          ? "keys"
          : `e.${arg}`
        : identifier(arg!, "keys");
      return `[...${keys}].map(key => list.getItem(key))${path.length ? `.map(row => row?.${path.join(".")})` : ""}`;
    }
    return literal(raw);
  }

  private writeAction(
    out: CodeWriter,
    action: InteractionAction,
    context: {
      node: NodeEntry;
      trigger: string;
      fields: boolean;
      args?: readonly string[];
    },
  ): void {
    const value = (raw: unknown) => this.eventValue(raw, context);
    const list =
      "collectionId" in action
        ? this.rowSources.get(action.collectionId)
        : undefined;
    const listName = list?.name ?? "list";
    switch (action.opcode) {
      case "setState": {
        const variable = this.variables.get(action.variableId);
        if (!variable)
          return this.keepDo(
            out,
            action,
            action.variableId.startsWith("data:variable:")
              ? "a project variable (ADR-296 Phase 3: state/project.ts)"
              : "a variable not on this page",
          );
        const setter = variable.setter;
        if (action.op === "toggle")
          return void out.line(
            typeof action.value === "string"
              ? `${setter}(v => v === ${literal(action.value)} ? ${literal(variable.entry.defaultValue)} : ${literal(action.value)});`
              : `${setter}(v => !v);`,
          );
        if (action.op === "increment")
          return void out.line(`${setter}(v => v + ${action.value ?? 1});`);
        if (action.op === "reset")
          return void out.line(`${setter}(${this.initialValue(variable)});`);
        let next = value(action.value);
        // (A key list into a text variable: a single selection's key. A ComboBox · Tabs report
        // the key itself — RAC `onSelectionChange(key)` — not a Set.)
        if (
          variable.entry.valueType === "selectionKeys" &&
          action.value === "!event.keys"
        )
          next = `${next} === 'all' ? 'all' : [...${next}].map(String)`;
        else if (
          !variable.selection &&
          typeof action.value === "string" &&
          /^!event\.keys$/.test(action.value)
        )
          next =
            conceptStateOf(this.doc.typeOf(context.node), context.trigger)
              ?.valueType === "key"
              ? `${next} ?? ''`
              : `[...${next}][0] ?? ''`;
        return void out.line(`${setter}(${next});`);
      }
      case "update": {
        const key = value(action.key);
        const keys = typeof action.key === "string" && /keys$/.test(action.key);
        const field = action.field
          ? this.doc.fieldKey(action.collectionId, action.field)
          : undefined;
        const patch = field
          ? `{...${listName}.getItem(id), ${property(field)}: ${value(action.value)}}`
          : value(action.value);
        if (keys)
          out.line(`for (let id of ${key}) ${listName}.update(id, ${patch});`);
        else
          out.line(
            `${listName}.update(${key}, ${patch.replace(/\(id\)/, `(${key})`)});`,
          );
        return;
      }
      case "moveBefore":
      case "moveAfter": {
        const target = value(action.key);
        const keys = value(action.keys);
        if (action.dropPosition !== undefined) {
          const side = value(action.dropPosition);
          out.line(
            `if (${side} === 'before') ${listName}.moveBefore(${target}, ${keys});`,
          );
          out.line(
            `else if (${side} === 'after') ${listName}.moveAfter(${target}, ${keys});`,
          );
        } else out.line(`${listName}.${action.opcode}(${target}, ${keys});`);
        return;
      }
      case "move":
        // (`useTreeData.move(key, toParentKey, index)` — a parent key; E10.)
        return void out.line(
          action.toParentKey !== undefined
            ? `${listName}.move(${value(action.key)}, ${value(action.toParentKey)}, ${value(action.toIndex)});`
            : `${listName}.move(${value(action.key)}, ${value(action.toIndex)});`,
        );
      case "removeSelectedItems":
        return void out.line(`${listName}.removeSelectedItems();`);
      case "remove": {
        // (A key list — a selection's `keys` — spreads; one key is one argument, E12.)
        const keys =
          typeof action.keys === "string" &&
          action.keys.startsWith("!") &&
          /keys$/.test(action.keys);
        return void out.line(
          `${listName}.remove(${keys ? "..." : ""}${value(action.keys)});`,
        );
      }
      case "append":
      case "prepend":
        // (`useTreeData.append(parentKey, …)` — a parent key; E10.)
        return void out.line(
          `${listName}.${action.opcode}(${action.parentKey !== undefined ? `${value(action.parentKey)}, ` : ""}${value(action.value)});`,
        );
      case "insert":
        return void out.line(
          `${listName}.insert(${action.parentKey !== undefined ? `${value(action.parentKey)}, ` : ""}${value(action.index)}, ${value(action.value)});`,
        );
      case "insertBefore":
      case "insertAfter":
        return void out.line(
          `${listName}.${action.opcode}(${value(action.key)}, ${value(action.value)});`,
        );
      case "reload":
      case "loadMore":
        return void out.line(`${listName}.${action.opcode}();`);
      // (ADR-324 — a rows' choice is the call's `{ scope }`.)
      case "saveChanges":
        return void out.line(
          `${listName}.saveChanges(${action.scope ? `{ scope: ${literal(action.scope)} }` : ""});`,
        );
      case "discardChanges":
        return void out.line(
          `${listName}.discardChanges(${
            action.scope
              ? `{ scope: ${literal(action.scope)} }`
              : action.keys !== undefined
                ? value(action.keys)
                : ""
          });`,
        );
      case "setFilterText":
        return void out.line(
          `${listName}.setFilterText(${value(action.value)});`,
        );
      case "emit": {
        // ADR-294 — the component's callback prop (an origin rule: its component's file).
        const definitionId = this.doc.componentOf(context.node.id);
        const event = componentPropertiesOf(
          definitionId ? this.doc.get(definitionId) : undefined,
        )?.find((item) => item.key === action.propertyKey);
        const callback = event
          ? componentEventAttribute(event)
          : action.propertyKey;
        return void out.line(
          `props.${callback}?.(${action.value !== undefined ? value(action.value) : ""});`,
        );
      }
      case "toast": {
        // ADR-295 후속 C5 — the Do's S2 options as RAC's queue takes them: the variant in the
        // content, the timeout in the options (`UNSTABLE_ToastQueue.add(content, {timeout})`).
        this.toasts = true;
        const fields = [
          `title: ${literal(action.message)}`,
          ...(action.variant ? [`variant: ${literal(action.variant)}`] : []),
        ];
        const options =
          action.timeout !== undefined ? `, {timeout: ${action.timeout}}` : "";
        if (!action.actionLabel)
          return void out.line(`queue.add({${fields.join(", ")}}${options});`);
        // 295 후속 C8 — S2 `ToastOptions` `actionLabel` · `shouldCloseOnAction` · `onAction`: the
        // button's Dos as the arrow's body (a closure over the handler's event).
        fields.push(`actionLabel: ${literal(action.actionLabel)}`);
        if (action.shouldCloseOnAction)
          fields.push("shouldCloseOnAction: true");
        const nested = action.onAction ?? [];
        if (!nested.length)
          return void out.line(`queue.add({${fields.join(", ")}}${options});`);
        const isAsync = nested.some(
          (item) =>
            item.opcode === "callEndpoint" ||
            item.opcode === "invokeCollectionAction",
        );
        out
          .line(
            `queue.add({${fields.join(", ")}, onAction: ${isAsync ? "async " : ""}() => {`,
          )
          .in();
        for (const item of nested) this.writeAction(out, item, context);
        return void out.out().line(`}}${options});`);
      }
      case "navigate": {
        this.navigate = true;
        const page = this.doc.get(action.pageId);
        return void out.line(
          `navigate(${literal(page?.kind === "page" ? page.route : "/")});`,
        );
      }
      case "invokeCollectionAction": {
        const collection = this.doc.get(action.collectionId);
        const stored =
          collection?.kind === "collection"
            ? collection.actions?.find((item) => item.id === action.actionId)
            : undefined;
        if (!stored || collection?.kind !== "collection")
          return this.keepDo(out, action, "Business action definition missing");
        // (The action names its fields by id; the run reads a row by key.)
        const definition = resolveBusinessActionFields(
          stored,
          collection.schema,
        );
        this.import(CODE_VIEW_HELPERS_MODULE, "businessActionRefusal");
        out.line("{").in();
        out.line(`const actionInput = ${value(action.value)};`);
        out.line(
          "const actionRows = Array.isArray(actionInput) ? actionInput : [actionInput];",
        );
        out.line(`const actionDefinition = ${literal(definition)};`);
        out.line(
          "if (!actionRows.length || actionRows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error('Expected rows');",
        );
        out.line(
          "const refusals = actionRows.map(row => businessActionRefusal(actionDefinition, row));",
        );
        if (definition.partial)
          out.line(
            "if (refusals.every(Boolean)) throw new Error(refusals.join(' · '));",
          );
        if (!definition.partial)
          out.line(
            "if (refusals.some(Boolean)) throw new Error(refusals.filter(Boolean).join(' · '));",
          );
        if (definition.confirmation)
          out.line(
            `if (!window.confirm(${literal(definition.confirmation)})) return;`,
          );
        out.line("const failures = [];");
        out
          .line("for (let index = 0; index < actionRows.length; index++) {")
          .in();
        out.line(
          "if (refusals[index]) { failures.push(refusals[index]); continue; }",
        );
        out.line("try {").in();
        const endpointId = `data:endpoint:${definition.endpointId.replace(/^data:endpoint:/, "")}`;
        const endpoint = this.doc.get(endpointId);
        if (endpoint?.kind === "endpoint") {
          const name = identifier(endpoint.name, "endpoint");
          const line = `import ${name} from './api/${name}';`;
          if (!this.dataImports.includes(line)) this.dataImports.push(line);
          out.line(`await ${name}({body: actionRows[index]});`);
        } else out.line("throw new Error('Business action endpoint missing');");
        out.out().line("} catch (error) { failures.push(String(error)); }");
        out.out().line("}");
        for (const id of definition.refresh ?? [])
          this.writeAction(
            out,
            {
              opcode: "reload",
              collectionId: `data:collection:${id.replace(/^data:collection:/, "")}`,
            },
            context,
          );
        out.line("if (failures.length) throw new Error(failures.join(' · '));");
        return void out.out().line("}");
      }
      case "callEndpoint": {
        // ADR-296 E11 — the endpoint by its name (its file `api/<name>.ts`).
        const declared = this.doc.get(action.endpointId);
        if (declared?.kind === "endpoint") {
          const name = identifier(declared.name, "endpoint");
          const line = `import ${name} from './api/${name}';`;
          if (!this.dataImports.includes(line)) this.dataImports.push(line);
          return void out.line(
            `await ${name}(${action.body !== undefined ? `{body: ${value(action.body)}}` : ""});`,
          );
        }
        const endpoint = this.doc.input.endpoints?.find(
          (entry) =>
            `data:endpoint:${entry.id}` === action.endpointId ||
            entry.id === action.endpointId,
        );
        const method = endpoint?.method ?? "POST";
        const body =
          action.body !== undefined
            ? `, body: JSON.stringify(${value(action.body)})`
            : "";
        return void out.line(
          `await fetch(${literal(endpoint?.url ?? "")}, {method: ${literal(method)}${body}});`,
        );
      }
      case "capability": {
        // ADR-296 E4 · E13 — a target that is not a node of this page: the Do by its reference.
        const onPage =
          "nodeId" in action.target && this.nodeIds.has(action.target.nodeId);
        const target = onPage
          ? this.doc.node((action.target as { nodeId: string }).nodeId)
          : undefined;
        const def = target
          ? resolveCapabilities(this.doc.typeOf(target))[action.capabilityId]
          : undefined;
        if (target && !def)
          return this.keepDo(
            out,
            action,
            `${action.capabilityId}: not a capability of this component`,
          );
        if (!target || !def) {
          const ref = this.targetRef(
            action.target as unknown as Record<string, unknown>,
          );
          this.import(CODE_VIEW_HELPERS_MODULE, "capability");
          return void out.line(
            `capability(${literal(action.capabilityId)}, {target: ${ref === null ? "null" : literal(ref)}${action.value !== undefined ? `, value: ${value(action.value as Scalar)}` : ""}});`,
          );
        }
        if (def.imperative)
          return void out.line(
            `${this.refs.get(target.id) ?? `${this.nodeNames.get(target.id)}Ref`}.current?.${action.capabilityId}();`,
          );
        const prop = def.prop.startsWith("style.") ? "isVisible" : def.prop;
        const state = this.namedStateOf(target.id, prop);
        if (!state)
          return this.keepDo(
            out,
            action,
            `${action.capabilityId}: no state to write`,
          );
        let next: string;
        if (def.prop.startsWith("style."))
          next =
            action.capabilityId === "hide"
              ? "false"
              : action.capabilityId === "show"
                ? "true"
                : "v => !v";
        else if (def.value === "!self") next = "v => !v";
        else if (def.value === "!param") {
          const param = value(action.value);
          next =
            def.op === "add"
              ? `v => new Set([...v, ${param}])`
              : def.op === "remove"
                ? `v => new Set([...v].filter(key => key !== ${param}))`
                : param;
        } else if (Array.isArray(def.value) && state.selection)
          next = "new Set()";
        else next = literal(def.value);
        return void out.line(`${state.setter}(${next});`);
      }
    }
  }

  /* ── JSX ── */

  /** A variable written only by `node`'s `callback` with its event value (the controlled pair). */
  private controlledBy(
    node: NodeEntry,
    type: string,
  ): Map<string, { variable: VariableCode; callback: string }> {
    const out = new Map<string, { variable: VariableCode; callback: string }>();
    for (const rule of this.rules.get(node.id) ?? []) {
      const state = stateProp(type, rule.trigger);
      const [action] = rule.actions;
      if (
        !state ||
        rule.actions.length !== 1 ||
        action?.opcode !== "setState" ||
        action.op !== "set"
      )
        continue;
      if (
        typeof action.value !== "string" ||
        !/^!event\.(value|keys|descriptor|isSelected)$/.test(action.value)
      )
        continue;
      const variable = this.variables.get(action.variableId);
      if (!variable || variable.entry.source) continue;
      // (Only writer: no other rule writes it.)
      const writers = this.doc.interactions.filter((other) =>
        catalogActionsDeep(other.actions).some(
          (item) =>
            item.opcode === "setState" && item.variableId === variable.entry.id,
        ),
      );
      if (writers.length !== 1) continue;
      // (Same start: the control's own default is the variable's.)
      const declared = this.propValue(node, state.defaultProp ?? state.prop);
      const single =
        !variable.selection &&
        variable.entry.valueType !== "selectionKeys" &&
        Array.isArray(declared) &&
        declared.length === 1;
      const start = single
        ? JSON.stringify(declared[0])
        : variable.selection
          ? JSON.stringify(Array.isArray(declared) ? declared : [])
          : JSON.stringify(
              declared ?? (variable.entry.valueType === "boolean" ? false : ""),
            );
      const own = variable.selection
        ? JSON.stringify(
            Array.isArray(variable.entry.defaultValue)
              ? variable.entry.defaultValue
              : [],
          )
        : JSON.stringify(variable.entry.defaultValue);
      const sort = this.isSortVariable(variable.entry);
      if (start !== own && !sort) continue;
      out.set(rule.trigger, { variable, callback: rule.trigger });
      void state;
    }
    return out;
  }

  private propValue(node: NodeEntry, prop: string): unknown {
    const write = node.props[prop];
    return write?.kind === "set" ? write.value : undefined;
  }

  private writeJsx(out: CodeWriter): void {
    const body = this.page.children
      .map((id) => this.doc.node(id))
      .find((node) => !!node && isBodyType(this.doc.typeOf(node)));
    const roots = this.page.children.flatMap((id) => {
      const node = this.doc.node(id);
      // (The page's body is the page itself — its children are the fragment.)
      return node && isBodyType(this.doc.typeOf(node)) ? node.children : [id];
    });
    const head = (writer: CodeWriter) => this.writeHead(writer);
    // ADR-296 E7 — a body with its own props · rules · states is the page element (`<Page …>`).
    if (body && this.bodyIsElement(body)) {
      this.writeNode(out, body.id, undefined, "Page", head);
      return;
    }
    // (A page with a layout: its body is the layout's instance — the page's content is the slot
    //  fills; the content slot's are the fragment's children, another slot's are its `<Slot>`.)
    const fills = body
      ? codeViewSlotFills(this.doc.input.reader as never, body)
      : [];
    out.line("<>");
    out.in();
    head(out);
    for (const id of [
      ...roots,
      ...fills.filter((fill) => fill.root).flatMap((fill) => fill.childIds),
    ])
      this.writeNode(out, id, undefined);
    if (body && body.id === this.outletId) this.writeOutlet(out);
    if (body)
      this.writeSlots(
        out,
        body.id,
        fills.filter((fill) => !fill.root),
        undefined,
      );
    out.out();
    out.line("</>");
  }

  /**
   * ADR-296 Phase 5 · Decision 4 — an instance's `overrides`: per position (its inner path), the
   * position's props · `hidden` · per When `rules({inherited, own})` (undefined = none).
   */
  private overridesCode(
    node: NodeEntry,
    depth: number,
    /** ADR-301 Decision 2 — a nested instance position of an expanded instance: its insides only. */
    prefix?: string,
  ): string | undefined {
    const reader = this.doc.input.reader as never;
    const keyOf = (address: InstanceAddress) => {
      const key = codeViewAddressKey(reader, address);
      if (!key || prefix === undefined) return key;
      return key.startsWith(`${prefix}/`)
        ? key.slice(prefix.length + 1)
        : undefined;
    };
    interface Position {
      address: InstanceAddress;
      patch?: DescendantPatchFields;
      own: InteractionEntry[];
    }
    const positions = new Map<string, Position>();
    for (const override of node.descendantOverrides) {
      if (override.kind === "replace") continue;
      const key = keyOf(override.address);
      if (key)
        positions.set(key, {
          address: override.address,
          patch: override,
          own: [],
        });
    }
    for (const rule of this.addressRules) {
      if (rule.ownerId !== node.id) continue;
      const key = keyOf(rule.address!);
      if (!key) continue;
      const position = positions.get(key) ?? {
        address: rule.address!,
        own: [],
      };
      position.own.push(rule);
      positions.set(key, position);
    }
    const pad = "  ".repeat(depth + 1);
    const entries: string[] = [];
    for (const [key, position] of positions) {
      const fields: string[] = [];
      for (const [prop, write] of Object.entries(
        position.patch?.props ?? {},
      ) as [string, { kind: string; value?: unknown }][])
        if (write.kind === "set") {
          const code = this.propCode(
            write.value as AuthoredValue,
            undefined,
            prop,
          );
          if (code === undefined) continue;
          fields.push(
            `${/^[A-Za-z_$][\w$]*$/.test(prop) ? prop : literal(prop)}: ${
              code.startsWith("{")
                ? code.slice(1, -1)
                : code.replace(/^"(.*)"$/, (_m, text: string) =>
                    literal(text.replace(/\\"/g, '"')),
                  )
            }`,
          );
        }
      if (position.patch?.enabled !== undefined)
        fields.push(`hidden: ${String(!position.patch.enabled)}`);
      // Rules by When: the origin's (off · replaced) and this position's own.
      const target = position.address.templatePath.at(-1);
      const targetClass = target
        ? codeViewTreeClasses(reader, [position.address.templatePath[0]!]).get(
            target,
          )
        : undefined;
      const keys =
        target && targetClass
          ? codeViewRuleKeys(reader, target, targetClass)
          : new Map<string, string>();
      const inherited = new Map<string, string[]>();
      const replacing = new Set<string>();
      for (const [ruleId, value] of Object.entries(
        position.patch?.interactions ?? {},
      )) {
        const origin = this.doc.get(ruleId);
        const name = keys.get(ruleId);
        if (origin?.kind !== "interaction" || !name) continue;
        const list = inherited.get(origin.trigger) ?? [];
        if (value === "off") list.push(`${name}: 'off'`);
        else {
          const own = position.own.find((rule) => rule.id === value);
          if (!own) continue;
          replacing.add(own.id);
          list.push(`${name}: ${this.ruleFunction(own, node, `${pad}  `)}`);
        }
        inherited.set(origin.trigger, list);
      }
      const own = new Map<string, string[]>();
      for (const rule of position.own) {
        if (replacing.has(rule.id)) continue;
        const list = own.get(rule.trigger) ?? [];
        list.push(this.ruleFunction(rule, node, `${pad}  `));
        own.set(rule.trigger, list);
      }
      for (const trigger of new Set([...inherited.keys(), ...own.keys()])) {
        this.import(CODE_VIEW_HELPERS_MODULE, "rules");
        const parts = [
          ...(inherited.get(trigger)?.length
            ? [`inherited: {${inherited.get(trigger)!.join(", ")}}`]
            : []),
          ...(own.get(trigger)?.length
            ? [`own: [${own.get(trigger)!.join(", ")}]`]
            : []),
        ];
        // (`property:<key>` — a component event's When — is a quoted key.)
        const name = /^[A-Za-z_$][\w$]*$/.test(trigger)
          ? trigger
          : literal(trigger);
        fields.push(`${name}: rules({${parts.join(", ")}})`);
      }
      if (fields.length)
        entries.push(`${pad}${literal(key)}: {${fields.join(", ")}},`);
    }
    if (!entries.length) return undefined;
    return `{{\n${entries.join("\n")}\n${"  ".repeat(depth)}}}`;
  }

  /**
   * An instance position's rule as one arrow function (`(e) => {…}` — its Dos; the When's event
   * arguments are its parameters — 판독 Phase 5 MEDIUM-1; a received component event gives its
   * value — ADR-294, as on a page handler).
   */
  private ruleFunction(
    rule: InteractionEntry,
    node: NodeEntry,
    indent: string,
  ): string {
    const args = componentEventKeyOf(rule.trigger)
      ? COMPONENT_EVENT_ARGS
      : (eventArgNames(rule.trigger)[0] ?? []);
    const fields = eventArgsAreFields(rule.trigger);
    const body = new CodeWriter();
    for (let index = 0; index < indent.length / 2 + 1; index += 1) body.in();
    for (const action of rule.actions)
      this.writeAction(body, action, {
        node,
        trigger: rule.trigger,
        fields,
        args,
      });
    const params = fields
      ? "e"
      : args.map((arg) => identifier(arg, "value")).join(", ");
    const isAsync = rule.actions.some(
      (action) =>
        action.opcode === "callEndpoint" ||
        action.opcode === "invokeCollectionAction",
    );
    return `${isAsync ? "async " : ""}(${params}) => {\n${body.done().code}${indent}}`;
  }

  /** ADR-296 Phase 5 — a user component's name for its instance (undefined = not an instance). */
  private componentTag(node: NodeEntry): string | undefined {
    if (node.definitionId.startsWith("lib:")) return undefined;
    return codeViewProjectNames(this.doc.input.reader as never).components.get(
      node.definitionId,
    );
  }

  /**
   * ADR-296 follow-up (2026-11-05) — a palette origin's instance is written by its palette type
   * (`<Popover>` — the name `catalogPaletteDefinitionId` reads back to the same origin), not by its
   * template root's RAC type (`<DialogTrigger>` — read back as a bare DialogTrigger node). Undefined
   * = the two agree (Button · Card …) or not a palette origin.
   */
  private originTag(
    node: Pick<NodeEntry, "definitionId">,
    type: string,
  ): string | undefined {
    const prefix = "lib:definition:origin-";
    if (!node.definitionId.startsWith(prefix)) return undefined;
    const reusableId = node.definitionId.slice(prefix.length);
    const entry = getReusableEntries().find(
      (item) => item.reusableId === reusableId,
    );
    return entry &&
      entry.type !== type &&
      PALETTE_REUSABLE_ORIGIN_TYPES.includes(entry.type)
      ? entry.type
      : undefined;
  }

  /**
   * A tag's import: its component file (`@composition/components/<file>`, 사용자 결정 2026-12-04).
   * An HTML element (a frame's, the page's `body`) is none. Returns the tag to write: the file's own
   * name's component takes its alias (`codeViewComponentsAlias`).
   */
  private importType(type: string): string {
    if (HTML_ELEMENT_TAGS.has(type) || !/^[A-Z]/.test(type)) return type;
    const tag = this.ownTag(type);
    this.useComponent(
      type,
      tag === type ? type : `${type} as ${tag}`,
      codeViewComponentModule(type),
    );
    return tag;
  }

  /**
   * One use of a component name here: the files of the components around it that export it
   * (outermost first — S2 방식, 사용자 결정 2026-12-05), then its own module.
   */
  private useComponent(type: string, name: string, own: string): void {
    const reader = this.doc.input.reader as never;
    const modules = [
      ...new Set(
        this.holders
          .filter((file) => codeViewFileExports(reader, file).has(type))
          .map((file) => `${CODE_VIEW_COMPONENTS_MODULE}/${file}`),
      ),
    ];
    const entry = this.componentUses.get(type) ?? { name, uses: [] };
    entry.uses.push([...modules.filter((module) => module !== own), own]);
    this.componentUses.set(type, entry);
  }

  /**
   * Each component name from one module (two would be a duplicate import): the outermost module
   * every use may import it from — its own when the uses share none (a Button on the page and a
   * Button in a Gantt).
   */
  private importComponents(): void {
    for (const { name, uses } of this.componentUses.values()) {
      const module = uses[0]!.find((candidate) =>
        uses.every((use) => use.includes(candidate)),
      )!;
      this.import(module, name);
    }
  }

  /**
   * The component being written is around what is written next (its parts' imports read it) —
   * until the element's writer returns (`writeNode` · `writePosition` restore the depth).
   */
  private hold(type: string): void {
    // (A component's own file — a Library original, a user component — defines it: every part from
    //  its own file, as S2's `src/Picker.tsx` imports Text from `./Content`.)
    if (this.component) return;
    if (/^[A-Z]/.test(type) && !HTML_ELEMENT_TAGS.has(type))
      this.holders.push(codeViewComponentFile(type));
  }

  /** Runs an element's writer and drops the components it held. */
  private held(write: () => void): void {
    const depth = this.holders.length;
    try {
      write();
    } finally {
      this.holders.length = depth;
    }
  }

  /** A component's tag in this file — its alias when it is the file's own function's name. */
  private ownTag(type: string): string {
    return type === this.ownName ? this.ownAlias : type;
  }

  /**
   * ADR-301 Decision 1 — the template root an instance is written as (its tree), when the code
   * can say all it holds there: its patches · fills at positions, one rule per position's When —
   * else (a swap · an origin rule turned off · a bound list · its own text or children) the element with its
   * `overrides` (296 — the code stays a 1:1 projection).
   */
  private expandedRootOf(
    node: NodeEntry,
  ):
    | { readonly root: string; readonly bound: ReadonlyMap<string, number> }
    | undefined {
    const reader = this.doc.input.reader as never;
    const root = codeViewExpandedRoot(reader, node.definitionId);
    // (Its own children — written before the positions, placed after them by the resolver: the
    // tree cannot say them in place — 판독 HIGH-1.)
    if (!root || node.binding || node.children.length) return undefined;
    const bound = codeViewExpandedBoundKeys(reader, root);
    const text = node.props.children;
    if (text?.kind === "set" && !bound.has("children")) return undefined;
    for (const override of node.descendantOverrides) {
      if (override.kind === "replace") return undefined;
      if (Object.keys(override.interactions ?? {}).length) return undefined;
      if (override.address.instances[0] !== node.id) return undefined;
      if (!codeViewAddressKey(reader, override.address)) return undefined;
    }
    const whens = new Set<string>();
    for (const rule of this.addressRules) {
      if (rule.ownerId !== node.id) continue;
      const key = codeViewAddressKey(reader, rule.address!);
      if (!key) return undefined;
      const when = `${key}\u0000${rule.trigger}`;
      if (whens.has(when)) return undefined;
      whens.add(when);
    }
    return { root, bound };
  }

  /** ADR-301 — an expanded instance's template positions under its root element. */
  private writePositions(
    out: CodeWriter,
    node: NodeEntry,
    root: string,
    row: string | undefined,
  ): void {
    const template = this.doc.input.reader.library.templates.get(root as never);
    // (Every position's key is its class in the root's tree — one class table for all of them.)
    const classes = codeViewTreeClasses(this.doc.input.reader as never, [root]);
    for (const child of template?.children ?? [])
      // (not a Card's own drawn parts — S2's use code has no element for them)
      if (
        !(
          this.doc.typeOf(node) === "Card" &&
          codeViewOwnerDrawnPosition(
            this.doc.input.reader as never,
            child as string,
          )
        ) &&
        !codeViewEmptyStatePosition(
          this.doc.input.reader as never,
          template!.definitionId,
          child as string,
        ) &&
        !codeViewRuntimePart(this.doc.input.reader as never, child as string)
      )
        this.writePosition(out, node, [root, child as string], row, classes);
  }

  /**
   * ADR-301 Decision 1 · 2 · 3 — a template position of an expanded instance: its element (the
   * template node's type · a nested origin instance as one element), the instance's values there
   * (사용자 결정 5 — what it wrote: its patch, its props the position reads), `{false && …}` when off
   * (사용자 결정 3), its slot fill's nodes in place, its class (the key's last segment — the CSS
   * path's) and anchors on the position (`{kind: "position"}`).
   */
  private writePosition(
    out: CodeWriter,
    node: NodeEntry,
    path: readonly string[],
    row: string | undefined,
    /** The class table of the root's tree (`path[0]`) — a position's key (`codeViewAddressKey`). */
    classes: ReadonlyMap<string, string>,
  ): void {
    this.held(() => this.writePositionElement(out, node, path, row, classes));
  }

  private writePositionElement(
    out: CodeWriter,
    node: NodeEntry,
    path: readonly string[],
    row: string | undefined,
    classes: ReadonlyMap<string, string>,
  ): void {
    const reader = this.doc.input.reader as never;
    const template = this.doc.input.reader.library.templates.get(
      path.at(-1) as never,
    );
    if (!template) return;
    const address = {
      instances: [node.id],
      templatePath: path,
    } as unknown as InstanceAddress;
    const key = classes.get(path.at(-1)!);
    if (!key) return;
    const unit = codeViewPositionUnit(node.id, key);
    const override = node.descendantOverrides.find((item) =>
      codeViewSameAddress(item.address, address),
    );
    const patch = descendantPatchOf(override);
    const nested = isLibraryOrigin(template.definitionId);
    let type = codeViewTypeName(reader, template.definitionId);
    // (A frame is its HTML element — the instance's patch may name it, 사용자 결정 2026-11-24.)
    const framePosition = type === "frame";
    if (framePosition)
      type = catalogFrameElementType({
        elementType: writtenValue(patch?.props?.elementType),
      });
    const written =
      (nested ? this.originTag(template, type) : undefined) ?? type;
    const tag = this.importType(written);
    this.hold(written);
    const attributes: { part: CodeWriter; target: CodeViewAnchorTarget }[] = [];
    const attribute = (
      name: string,
      value: string,
      source: "prop" | "handler" | "metadata" | "overrides" = "prop",
      extra: Partial<Extract<CodeViewAnchorTarget, { kind: "attribute" }>> = {},
    ) =>
      attributes.push({
        part: new CodeWriter().write(`${name}=${value}`),
        target: { kind: "attribute", nodeId: unit, name, source, ...extra },
      });
    // The instance's values here: its props the position reads, then its patch (the patch wins).
    const values = new Map<string, AuthoredValue>();
    for (const [prop, from] of codeViewPositionBindings(template)) {
      const write = node.props[from];
      if (write?.kind === "set") values.set(prop, write.value);
    }
    for (const [prop, write] of Object.entries(patch?.props ?? {}))
      if (write.kind === "set") values.set(prop, write.value);
      else values.delete(prop);
    let text: string | RichText | undefined;
    for (const [prop, value] of values) {
      // (The frame's element is its tag, not an attribute.)
      if (framePosition && prop === "elementType") continue;
      if (
        prop === "children" &&
        (typeof value === "string" || isRichText(value))
      ) {
        text = value;
        continue;
      }
      const code = this.propCode(value, row, prop);
      if (code !== undefined) attribute(prop, code);
    }
    // Its own rules (one per When — `expandedRootOf`).
    for (const rule of this.addressRules)
      if (
        rule.ownerId === node.id &&
        codeViewSameAddress(rule.address, address) &&
        !DRAG_EVENTS.has(rule.trigger)
      )
        attribute(
          rule.trigger,
          `{${this.ruleFunction(rule, node, "  ".repeat(out.depth))}}`,
          "handler",
          { interactionIds: [rule.id] },
        );
    // A nested origin instance's insides — its `overrides`, keys from it (Decision 2).
    if (nested) {
      const inner = this.overridesCode(node, out.depth, key);
      if (inner) attribute("overrides", inner, "overrides");
    }
    attribute("className", `"${key.split("/").at(-1)!}"`, "metadata");
    const fill = override?.kind === "fillSlot" ? override.childIds : undefined;
    const off = (patch?.enabled ?? template.enabled ?? true) === false;
    // ADR-301 Decision 6 — an overlay body directly under its trigger: closed unless open (the
    // judgement Canvas uses — `catalogOverlayOpen`: the body's own value, else its trigger's; a
    // variable's Open is decided when it runs — closed, 사용자 결정 6).
    if (path.length === 2 && OVERLAY_BODY_TYPES.has(type)) {
      // (the boolean Open values a write list sets)
      const openOf = (writes: Record<string, unknown> | undefined) =>
        Object.fromEntries(
          ["isOpen", "defaultOpen"].flatMap((key) => {
            const write = writes?.[key] as
              { kind?: string; value?: unknown } | undefined;
            return write?.kind === "set" && typeof write.value === "boolean"
              ? [[key, write.value]]
              : [];
          }),
        );
      const body = {
        id: "body",
        parentId: "trigger",
        props: openOf(patch?.props as never),
        displayState: patch?.displayState ?? template.displayState,
      } as unknown as CatalogConsumerNode;
      const trigger = {
        id: "trigger",
        parentId: "",
        props: openOf(node.props as never),
      } as unknown as CatalogConsumerNode;
      const rootType = codeViewTypeName(
        reader,
        this.doc.input.reader.library.templates.get(path[0] as never)
          ?.definitionId ?? "",
      );
      this.bodies.set(
        unit,
        !catalogOverlayOpen(
          body,
          (id) => (id === "trigger" ? trigger : undefined),
          (item) => (item.id === "trigger" ? rootType : type),
        ),
      );
    }
    out.start();
    const from = out.length;
    if (off) out.write("{false && ");
    out.write(`<${tag}`);
    for (const { part, target } of attributes) {
      out.write(" ");
      const at = out.length;
      out.append(part).anchor(at, target);
    }
    const kids = fill ?? (nested ? [] : (template.children as string[]));
    if (!kids.length && text === undefined) out.write(" />");
    else if (!kids.length) {
      out.write(">");
      const at = out.length;
      out
        .write(this.childrenCode(text!, row))
        .anchor(at, { kind: "text", nodeId: unit });
      out.write(`</${tag}>`);
    } else {
      out.write(">").end().in();
      if (text !== undefined)
        out.anchorLine(this.childrenCode(text, row), {
          kind: "text",
          nodeId: unit,
        });
      if (fill) for (const child of fill) this.writeNode(out, child, row);
      else
        for (const child of kids)
          this.writePosition(out, node, [...path, child], row, classes);
      out.out().start().write(`</${tag}>`);
    }
    if (off) out.write("}");
    out.anchor(from, { kind: "position", ownerId: node.id, key });
    out.end();
  }

  private bodyIsElement(body: NodeEntry): boolean {
    return (
      Object.values(body.props).some((write) => write.kind === "set") ||
      (this.rules.get(body.id) ?? []).length > 0 ||
      [...this.ruleStates.values()].some(
        (state) => state.entry.ownerId === body.id,
      ) ||
      [...this.variables.values()].some(
        (variable) => variable.entry.source?.nodeId === body.id,
      )
    );
  }

  /** ADR-296 Phase 2 — the page's `meta` as React 19 head elements. */
  private writeHead(out: CodeWriter): void {
    const item = this.itemTitle;
    if (item) {
      const key = (id: string) =>
        this.doc.fieldKey(item.collectionId, id as never);
      // (A field key need not be an identifier: `row['post-title']`.)
      const title = member("row", key(item.titleFieldId)).slice("row".length);
      out.anchorLine(
        `<title>{${this.rowsOf(item.collectionId)}.find(row => ${member("row", item.keyFieldId ? key(item.keyFieldId) : "id")} === ${member("params", item.param)})?${title.startsWith(".") ? title : `.${title}`}}</title>`,
        { kind: "derived", key: "itemTitle" },
      );
    }
    const meta = this.page.meta;
    if (!meta) return;
    const anchor = { kind: "pageMeta", pageId: this.page.id } as const;
    const attr = (text: string) => literal(text).replace(/^'(.*)'$/, '"$1"');
    if (meta.title !== undefined)
      out.anchorLine(
        /[{}<>]/.test(meta.title)
          ? `<title>{${literal(meta.title)}}</title>`
          : `<title>${meta.title}</title>`,
        anchor,
      );
    if (meta.description !== undefined)
      out.anchorLine(
        `<meta name="description" content=${attr(meta.description)} />`,
        anchor,
      );
    if (meta.socialImage !== undefined)
      out.anchorLine(
        `<meta property="og:image" content=${attr(meta.socialImage)} />`,
        anchor,
      );
    if (meta.hidden?.search)
      out.anchorLine('<meta name="robots" content="noindex" />', anchor);
    if (meta.hidden?.sitemap)
      out.anchorLine('<meta name="sitemap" content="exclude" />', anchor);
  }

  /** ADR-296 Phase 5 — an instance's deeper slot positions as `<Slot name="<path>">`. */
  private writeSlots(
    writer: CodeWriter,
    ownerId: string,
    slots: ReturnType<typeof codeViewSlotFills>,
    row: string | undefined,
  ): void {
    if (slots.length) this.import(CODE_VIEW_HELPERS_MODULE, "Slot");
    const jsx = (text: string) => literal(text).replace(/^'(.*)'$/, '"$1"');
    for (const slot of slots) {
      writer.start();
      const at = writer.length;
      if (!slot.childIds.length) {
        writer.write(`<Slot name=${jsx(slot.key)} />`);
      } else {
        writer
          .write(`<Slot name=${jsx(slot.key)}>`)
          .end()
          .in();
        for (const child of slot.childIds) this.writeChild(writer, child, row);
        writer.out().start().write("</Slot>");
      }
      writer.anchor(at, {
        kind: "derived",
        key: `slot:${ownerId}:${slot.key}`,
      });
      writer.end();
    }
  }

  private writeNode(
    out: CodeWriter,
    id: string,
    row: string | undefined,
    /** ADR-296 E7 — the page body as the page element (`<Page …>`). */
    as?: string,
    /** Elements written first inside it (the page's `<title>` · `<meta>`). */
    head?: (out: CodeWriter) => void,
  ): void {
    this.held(() => this.writeNodeElement(out, id, row, as, head));
  }

  private writeNodeElement(
    out: CodeWriter,
    id: string,
    row: string | undefined,
    as?: string,
    head?: (out: CodeWriter) => void,
  ): void {
    const node = this.rowView(this.doc.node(id));
    if (!node) return;
    let type = this.doc.typeOf(node);
    // (A frame is its HTML element — `<section>` · `<nav>` …, a `<div>` by default: 사용자 결정 2026-11-24.)
    const frameNode = type === "frame";
    if (frameNode)
      type = catalogFrameElementType({
        elementType: writtenValue(node.props.elementType),
      });
    // ADR-296 Phase 5 — an instance of a user component is its component (`<Picker …/>`).
    const component = as ? undefined : this.componentTag(node);
    // ADR-301 — a trigger · structure Library instance is its template tree (its root's RAC type).
    const expansion = as || component ? undefined : this.expandedRootOf(node);
    const expanded = expansion?.root;
    const bound = expansion?.bound;
    // (An expanded frame-rooted origin — an App header: its element is the template's unless the
    // instance names one.)
    if (frameNode && expanded && node.props.elementType?.kind !== "set")
      type = catalogFrameElementType(
        ((
          this.doc.input.reader as unknown as {
            library: { templates: ReadonlyMap<string, { props?: unknown }> };
          }
        ).library.templates.get(expanded)?.props as
          Record<string, unknown> | undefined) ?? {},
      );
    const origin =
      as || component || expanded ? undefined : this.originTag(node, type);
    if (as) this.import(CODE_VIEW_HELPERS_MODULE, as);
    else if (component) {
      const line = `import {${component}} from './components/${component}';`;
      if (!this.dataImports.includes(line)) this.dataImports.push(line);
    } else {
      this.importType(origin ?? type);
      this.hold(origin ?? type);
    }
    const attributes: { part: CodeWriter; target: CodeViewAnchorTarget }[] = [];
    const attribute = (
      name: string,
      value: string | CodeWriter,
      source:
        "prop" | "state" | "dnd" | "ref" | "metadata" | "overrides" = "prop",
    ) => {
      const part = new CodeWriter().write(`${name}=`);
      if (typeof value === "string") part.write(value);
      else part.append(value);
      attributes.push({
        part,
        target: { kind: "attribute", nodeId: node.id, name, source },
      });
    };
    let text: string | RichText | undefined;
    // ADR-294 Decision 6 — a user component instance's properties by their names (`role={…}`), a
    // variable property's reference as the variable (`role={roleFilter}`).
    const properties = new Map(
      (componentPropertiesOf(this.doc.get(node.definitionId)) ?? []).map(
        (property) => [property.key, property],
      ),
    );
    for (const [prop, write] of Object.entries(node.props)) {
      if (write.kind !== "set") continue;
      // (The frame's element is its tag, not an attribute.)
      if (frameNode && prop === "elementType") continue;
      // (ADR-287 — a prop a rule's implicit state holds is that state: its start is this value.)
      if (this.ruleStates.has(`${node.id}\u0000${prop}`)) continue;
      const value = write.value as AuthoredValue;
      // (ADR-301 — a prop its template's positions read is written at them, not on the root.)
      if (bound?.has(prop)) continue;
      if (
        prop === "children" &&
        (typeof value === "string" || isRichText(value))
      ) {
        text = value;
        continue;
      }
      const property = properties.get(prop);
      if (
        property?.kind === "variable" &&
        typeof value === "string" &&
        value.startsWith("!var.")
      ) {
        attribute(
          componentPropertyCodeName(property),
          `{${this.conditionValue(value).code}}`,
        );
        continue;
      }
      const code =
        (CODE_DATE_PROPS.has(prop) &&
        CATALOG_DATE_VALUE_TYPES.has(this.doc.typeOf(node))
          ? this.datePropCode(value)
          : undefined) ?? this.propCode(value, row, prop);
      if (code !== undefined)
        attribute(property ? componentPropertyCodeName(property) : prop, code);
    }
    // ADR-343 Decision 8 — a Meter · ProgressBar over a field with a limit reads its bounds from it.
    const limitSpread = this.limitSpread(node, type);
    if (limitSpread)
      attributes.unshift({
        part: new CodeWriter().write(limitSpread),
        target: { kind: "derived", key: `limit:${node.id}` },
      });
    // ADR-310 Phase 6 — a repeated item's key reads its row (`id={item.id}` · a Radio's `value`).
    const rowTemplate = this.rowTemplate;
    if (rowTemplate?.nodeId === node.id) {
      const written = attributes.findIndex(
        (item) =>
          item.target.kind === "attribute" &&
          item.target.name === rowTemplate.prop,
      );
      if (written >= 0) attributes.splice(written, 1);
      // (A collection item's typeahead text — RAC asks for it when the item is not plain text.)
      const frame = this.rowFrames.at(-1);
      // ADR-335 — a bound Timeline's item reads its row as the resolver draws it (`keyRowItem`).
      if (type === "TimelineItem" && frame)
        this.timelineRowAttributes(
          attributes,
          attribute,
          frame,
          node.props.date,
        );
      // ADR-335 Phase 2 — a bound EventCalendar's event reads its row as the resolver draws it
      //  (`applyCalendarRow`).
      if (type === "EventCalendarEvent" && frame)
        this.calendarRowAttributes(attributes, attribute, frame, node.props);
      if (
        !rowTemplate.mapped &&
        frame &&
        type !== "TabPanel" &&
        // (A Timeline item is no RAC collection item — an `li`, no typeahead.)
        type !== "TimelineItem" &&
        !attributes.some(
          (item) =>
            item.target.kind === "attribute" &&
            item.target.name === "textValue",
        )
      ) {
        attribute(
          "textValue",
          `{String(${frame.row ?? "item"}.${frame.label})}`,
        );
        attributes.unshift(attributes.pop()!);
      }
      // ADR-341 Decision 4 — an inactive choice's item cannot be picked (`fieldMap.disabled` in the document).
      if (
        frame?.roles?.disabled === "inactive" &&
        frame.fields?.has("inactive") &&
        !rowTemplate.mapped &&
        type !== "TabPanel" &&
        !attributes.some(
          (item) =>
            item.target.kind === "attribute" &&
            item.target.name === "isDisabled",
        )
      )
        attribute("isDisabled", `{${frame.row ?? "item"}.inactive}`);
      // (A Select's value shape is no item — only React's `key`: S2 `renderValue`.)
      if (rowTemplate.prop) {
        attribute(rowTemplate.prop, `{${rowTemplate.code}}`);
        attributes.unshift(attributes.pop()!);
      }
      // (An array's `map` keys its elements — React's `key`.)
      if (rowTemplate.mapped) {
        attribute("key", `{${rowTemplate.code}}`);
        attributes.unshift(attributes.pop()!);
      }
    }
    // Rules → handlers; a variable this control only writes → its controlled prop too.
    const controlled = this.controlledBy(node, type);
    for (const [, { variable, callback }] of controlled) {
      const state = stateProp(type, callback)!;
      // (The control's state prop already reads the variable — 「검색 추가」 · 「변수로 정하기」.)
      if (node.props[state.prop]) continue;
      // (A single selection's key in a text variable: `selectedKeys={[album]}`.)
      attribute(
        state.prop,
        state.prop === "selectedKeys" &&
          !variable.selection &&
          variable.entry.valueType !== "selectionKeys"
          ? `{[${variable.name}]}`
          : `{${variable.name}}`,
        "state",
      );
    }
    for (const variable of this.variables.values())
      if (variable.entry.source?.nodeId === node.id) {
        const callback = callbackOf(type, variable.entry.source.prop);
        attribute(variable.entry.source.prop, `{${variable.name}}`, "state");
        if (
          callback &&
          !(this.rules.get(node.id) ?? []).some(
            (rule) => rule.trigger === callback,
          )
        )
          attribute(
            callback,
            variable.entry.valueType === "selectionKeys"
              ? `{(keys) => ${variable.setter}(keys === 'all' ? 'all' : [...keys].map(String))}`
              : `{${variable.setter}}`,
            "state",
          );
      }
    for (const state of this.ruleStates.values())
      if (state.entry.ownerId === node.id) {
        const prop = (state.entry.id as string).split("\u0000")[1]!;
        if (prop === "isVisible") continue;
        attribute(prop, `{${state.name}}`, "state");
        const callback = callbackOf(type, prop);
        if (
          callback &&
          !(this.rules.get(node.id) ?? []).some(
            (rule) => rule.trigger === callback,
          )
        )
          attribute(callback, `{${state.setter}}`, "state");
      }
    const byTrigger = new Map<string, InteractionEntry[]>();
    for (const rule of this.rules.get(node.id) ?? [])
      if (!DRAG_EVENTS.has(rule.trigger))
        byTrigger.set(rule.trigger, [
          ...(byTrigger.get(rule.trigger) ?? []),
          rule,
        ]);
    for (const [trigger, rules] of byTrigger) {
      const handler = new CodeWriter();
      const slotTarget = {
        kind: "trigger" as const,
        interactionIds: rules.map((rule) => rule.id),
        ownerType: type,
      };
      const named = [...this.variables.values()].find(
        (variable) =>
          variable.entry.source?.nodeId === node.id &&
          callbackOf(type, variable.entry.source.prop) === trigger,
      );
      // (ADR-294 — a received component event is the instance's callback prop: `onSelect`.)
      const eventKey = componentEventKeyOf(trigger);
      const event =
        eventKey !== undefined
          ? [...properties.values()].find((item) => item.key === eventKey)
          : undefined;
      const attributeName = event ? componentEventAttribute(event) : trigger;
      const value =
        rules.length > 1
          ? this.namedHandlers(rules, node, trigger, attributeName, named)
          : this.handlerCode(
              rules,
              node,
              trigger,
              controlled.get(trigger)?.variable,
              named,
              out.depth,
            );
      const name = new CodeWriter().slot(attributeName, slotTarget);
      const part = new CodeWriter().append(name).write("=");
      part.write(`{${value}}`);
      attributes.push({
        part,
        target: {
          kind: "attribute",
          nodeId: node.id,
          name: attributeName,
          source: "handler",
          interactionIds: rules.map((rule) => rule.id),
        },
      });
      void handler;
    }
    const dnd = this.dndNames.get(node.id);
    if (dnd) attribute("dragAndDropHooks", `{${dnd}}`, "dnd");
    const ref = this.refs.get(node.id);
    if (ref) attribute("ref", `{${ref}}`, "ref" as never);
    // ADR-296 Phase 5 — the instance's own share inside its component (`overrides`).
    const overrides = expanded
      ? undefined
      : this.overridesCode(node, out.depth);
    if (overrides) attribute("overrides", overrides, "overrides");
    // ADR-296 Phase 5 — the node's declarations no RAC prop holds (a component's slot · a layout's
    // regions · placeholder · its presence conditions): one closed literal.
    const declared = {
      ...(node.slot ? { slot: node.slot } : {}),
      ...(node.regions ? { regions: node.regions } : {}),
      ...(node.placeholder ? { placeholder: true } : {}),
      ...(node.showWhen ? { showWhen: node.showWhen } : {}),
      ...(node.presentWhen ? { presentWhen: node.presentWhen } : {}),
    };
    if (Object.keys(declared).length)
      attribute("composition", `{${jsLiteral(declared)}}`, "overrides");
    // ADR-296 Phase 2 — the author's DOM id · classes · accessible name (`metadata`). An id the app
    // gave (`<type>_N`, ADR-248 4e-8 — every element has one) is the app's, not the author's.
    const metadata = node.metadata;
    const jsx = (text: string) => literal(text).replace(/^'(.*)'$/, '"$1"');
    // (ADR-308 R6: a node whose `id` prop is written — a selection item's RAC key — shows that
    //  one `id`: its HTML id is not a second `id=`, as the DOM gives RAC the key.)
    if (
      metadata?.htmlId &&
      !/^[a-z][a-z0-9-]*_\d+$/.test(metadata.htmlId) &&
      !attributes.some(
        (item) => item.target.kind === "attribute" && item.target.name === "id",
      )
    )
      attribute("id", jsx(metadata.htmlId), "metadata");
    // ADR-296 Phase 4 — a styled node's class first (its CSS rule's selector), then the author's.
    const className = [
      this.styled.has(node.id) ? this.nodeClasses.get(node.id) : undefined,
      metadata?.className,
    ]
      .filter(Boolean)
      .join(" ");
    if (className) attribute("className", jsx(className), "metadata");
    if (metadata?.ariaLabel && !node.props["aria-label"])
      attribute("aria-label", jsx(metadata.ariaLabel), "metadata");
    // ADR-310 Phase 6 — a repeated item written as its render function's body: its own binding is
    // the rows it repeats over (not a keyed container's).
    const binding =
      this.rowTemplate?.nodeId === node.id ? undefined : node.binding;
    // A bound list whose items repeat (`repeat`) writes its children; the repeated item is its rows'
    // render function (`<ListBox items={users}>{item => …}` · `<Collection items={users}>`).
    const framed =
      !!binding &&
      binding.key === undefined &&
      catalogHasRowTemplate(this.doc.input.reader as never, node.id as never);
    // ADR-296 Phase 5 — an instance's slot fills: the template root's are its children, a deeper
    // position's are a `<Slot name="<path>">` (a bound list's rows are its binding's).
    const fills =
      (binding && !framed) || expanded
        ? []
        : codeViewSlotFills(this.doc.input.reader as never, node);
    // ADR-310 Phase 6 — a repeated TreeItem's own TreeItems are sample rows: the child rows repeat
    // the same render function (`<Collection items={item.children}>{renderItem}</Collection>`).
    const treeRows =
      this.rowTemplate?.nodeId === node.id && type === "TreeItem"
        ? this.rowFrames.at(-1)
        : undefined;
    // (An owned copy of an origin's fixed runtime part — a Gantt's task editor · its Add task form —
    //  is the origin's, no position of the user's code: the same rule as a template position's.)
    const children = [
      ...node.children,
      ...fills.filter((fill) => fill.root).flatMap((fill) => fill.childIds),
    ].filter(
      (id) =>
        !codeViewRuntimePart(this.doc.input.reader as never, id) &&
        // (ADR-335 — a Timeline's empty state is its `renderEmptyState`, no child of the list —
        //  and has no public IllustratedMessage to import yet: not written.)
        !(
          type === "Timeline" &&
          catalogIsEmptyState(
            this.doc.typeOf(this.doc.node(id) ?? node),
            "Timeline",
          )
        ) &&
        (!treeRows ||
          this.doc.typeOf(this.doc.node(id) ?? node) !== "TreeItem"),
    );
    const slots = fills.filter((fill) => !fill.root);
    // (What makes the element a block — anything but its text inside.)
    const outlet = node.id === this.outletId;
    const block = !!(
      outlet ||
      children.length ||
      slots.length ||
      head ||
      expanded ||
      treeRows?.children
    );
    const writeSlots = (writer: CodeWriter) =>
      this.writeSlots(writer, node.id, slots, row);
    const visible = [...this.ruleStates.values()].find(
      (state) =>
        state.entry.ownerId === node.id &&
        (state.entry.id as string).endsWith("\u0000isVisible"),
    );
    out.start();
    const from = out.length;
    // ADR-296 Phase 2 — a node switched off for every consumer (`enabled: false`).
    const off = node.enabled === false && !as;
    if (off) out.write("{false && ");
    else if (visible && !as) out.write(`{${visible.name} && `);
    if (as) type = as;
    const tag = component ?? (as ? type : this.ownTag(origin ?? type));
    out.write(`<${tag}`);
    for (const { part, target } of attributes) {
      out.write(" ");
      const at = out.length;
      out.append(part).anchor(at, target);
    }
    const text$ = (code: string) => {
      const at = out.length;
      out.write(code).anchor(at, { kind: "text", nodeId: node.id });
    };
    if (framed)
      this.rowFrames.push(
        this.rowFrame(binding!, this.boundRows(node, binding!)),
      );
    const shorthand = this.itemsShorthand(type, children, slots, text);
    if (shorthand) {
      // (The only item repeats over the list's rows: the list takes them — `items` + render.)
      const frame = this.rowFrames.at(-1)!;
      out.write(" ");
      const at = out.length;
      out.write(`items={${frame.rows}}`).anchor(at, {
        kind: "attribute",
        nodeId: node.id,
        name: "items",
        source: "items",
      });
      out.write(">").end().in();
      head?.(out);
      this.writeRender(out, shorthand, frame, node.id);
      out.out().start().write(`</${tag}>`);
    } else if (binding && !framed) {
      const rows = this.boundRows(node, binding);
      const item = this.itemType(type);
      if (item === undefined) {
        // (A keyed binding — one row: its text and the descendants read its fields.)
        if (text !== undefined && !children.length) {
          out.write(">");
          text$(this.childrenCode(text, rows));
          out.write(`</${tag}>`);
        } else {
          out.write(">").end().in();
          if (text !== undefined)
            out.anchorLine(this.childrenCode(text, rows), {
              kind: "text",
              nodeId: node.id,
            });
          for (const child of children) this.writeNode(out, child, rows);
          out.out().start().write(`</${tag}>`);
        }
      } else {
        out.write(" ");
        const at = out.length;
        out.write(`items={${rows}}`).anchor(at, {
          kind: "attribute",
          nodeId: node.id,
          name: "items",
          source: "items",
        });
        out.write(">").end().in();
        const itemTag = this.importType(item);
        const key =
          resolveField(this.doc.collection(binding.collectionId)?.schema, "id")
            ?.key ?? "id";
        const map = binding.fieldMap;
        const label =
          map.label ??
          map.title ??
          map.name ??
          map.value ??
          Object.values(map).find(
            (id) => this.doc.fieldKey(binding.collectionId, id) !== key,
          );
        const labelKey = label
          ? this.doc.fieldKey(binding.collectionId, label)
          : key;
        out.anchorLine(
          `{item => <${itemTag} id={item.${key}} textValue={String(${member("item", labelKey)})}>{${member("item", labelKey)}}</${itemTag}>}`,
          { kind: "rows", nodeId: node.id },
        );
        out.out().start().write(`</${tag}>`);
      }
    } else if (!block && text === undefined) out.write(" />");
    else {
      out.write(">");
      if (!block) text$(this.childrenCode(text!, row));
      else {
        out.end().in();
        head?.(out);
        if (text !== undefined)
          out.anchorLine(this.childrenCode(text, row), {
            kind: "text",
            nodeId: node.id,
          });
        for (const child of children) this.writeChild(out, child, row);
        if (outlet) this.writeOutlet(out);
        writeSlots(out);
        if (treeRows?.children) {
          this.useComponent(
            "Collection",
            "Collection",
            "react-aria-components",
          );
          out.line(
            `<Collection items={item.${treeRows.tree ? "children" : treeRows.children}}>{renderItem}</Collection>`,
          );
        }
        if (expanded) this.writePositions(out, node, expanded, row);
        out.out().start();
      }
      out.write(`</${tag}>`);
    }
    if (framed) this.rowFrames.pop();
    if (off || (visible && !as)) out.write("}");
    out.anchor(
      from,
      as ? { kind: "derived", key: "page" } : { kind: "node", nodeId: node.id },
    );
    out.end();
  }

  /** ADR-310 Phase 6 — a binding's rows in the code, keyed by its schema's `id` field. */
  private rowFrame(binding: DataBindingRef, rows: string): RowFrame {
    // (ADR-341 Decision 4 — a connection to a field's choices: the rows are those choices, `value`
    //  keys each item, `label` names it, an inactive choice's item is disabled.)
    if (binding.options)
      return {
        rows,
        key: "value",
        label: "label",
        roles: { ...binding.fieldMap, disabled: "inactive" },
        fields: new Set(["value", "label", "tone", "color", "inactive"]),
        collectionId: binding.collectionId,
      };
    const schema = this.doc.collection(binding.collectionId)?.schema;
    const key = resolveField(schema, "id")?.key ?? "id";
    const children = binding.fieldMap?.children
      ? this.doc.fieldKey(binding.collectionId, binding.fieldMap.children)
      : undefined;
    const { children: childrenId, ...map } = binding.fieldMap ?? {};
    const labelId =
      map.label ??
      map.title ??
      map.name ??
      // (ADR-341 Decision 3 — a table that declares its title field names its rows by it.)
      this.doc.collection(binding.collectionId)?.titleField ??
      map.value ??
      Object.values(map).find(
        (id) => this.doc.fieldKey(binding.collectionId, id) !== key,
      );
    const label = labelId
      ? this.doc.fieldKey(binding.collectionId, labelId)
      : // (A text field names the item — the first, else the first other field.)
        ((
          schema?.find(
            (field) =>
              field.key !== key &&
              field.id !== childrenId &&
              (field.type === "string" || field.type === "text"),
          ) ??
          schema?.find((field) => field.key !== key && field.id !== childrenId)
        )?.key ?? key);
    const roles = Object.fromEntries(
      Object.entries(binding.fieldMap ?? {}).map(([role, id]) => [
        role,
        this.doc.fieldKey(binding.collectionId, id),
      ]),
    );
    const fields = new Set((schema ?? []).map((field) => field.key));
    // (`useTreeData`'s nodes: the key is the node's, the row its `value`, the children its own.)
    if (this.rowSources.get(binding.collectionId)?.tree)
      return {
        rows,
        key,
        label,
        children: "children",
        tree: true,
        roles,
        fields,
        collectionId: binding.collectionId,
      };
    return {
      rows,
      key,
      label,
      ...(children ? { children } : {}),
      roles,
      fields,
      collectionId: binding.collectionId,
    };
  }

  /**
   * ADR-335 — a bound Timeline's repeated item as the resolver draws each row (`resolver.ts`
   * `keyRowItem`): the date-axis roles give the title (`title`, else the row's `label` field), the
   * date (`start`, else an author's `{field}` date — the origin's sample date is no row's) and the
   * status (`color`, else the template's), the row's `description` field the description.
   */
  private timelineRowAttributes(
    attributes: { target: { kind: string; name?: string } }[],
    attribute: (name: string, code: string) => void,
    frame: RowFrame,
    authoredDate: unknown,
  ): void {
    const item = frame.row ?? "item";
    const roles = frame.roles ?? {};
    const written = (name: string) =>
      attributes.findIndex(
        (entry) =>
          entry.target.kind === "attribute" && entry.target.name === name,
      );
    const read = (name: string, field: string | undefined) => {
      const at = written(name);
      if (field === undefined) return;
      if (at >= 0) attributes.splice(at, 1);
      attribute(name, `{${member(item, field)}}`);
    };
    read(
      "label",
      roles.title ?? (frame.fields?.has("label") ? "label" : undefined),
    );
    if (roles.start) read("date", roles.start);
    else {
      // (A `{field}` date is the author's — it reads the row through `propCode`; a literal is the
      //  origin's sample, no row's.)
      const value =
        authoredDate &&
        typeof authoredDate === "object" &&
        "value" in authoredDate
          ? (authoredDate as { value: unknown }).value
          : authoredDate;
      const at = written("date");
      if (at >= 0 && !(typeof value === "string" && value.includes("{")))
        attributes.splice(at, 1);
    }
    read("status", roles.color);
    if (written("description") < 0 && frame.fields?.has("description"))
      read("description", "description");
  }

  /**
   * A bound EventCalendar's event as the resolver draws it (`applyCalendarRow`): its title is the
   * `title` role's (else the row's label, else its key); `start` · `end` · `allDay` · `color` ·
   * `resource` are their date-axis roles', else an author's `{field}` template (it reads the row
   * through `propCode`), else nothing — the origin's sample dates are no row's.
   */
  private calendarRowAttributes(
    attributes: { target: { kind: string; name?: string } }[],
    attribute: (name: string, code: string) => void,
    frame: RowFrame,
    authored: NodeEntry["props"],
  ): void {
    const item = frame.row ?? "item";
    const roles = frame.roles ?? {};
    const drop = (name: string) => {
      const at = attributes.findIndex(
        (entry) =>
          entry.target.kind === "attribute" && entry.target.name === name,
      );
      if (at >= 0) attributes.splice(at, 1);
    };
    drop("label");
    attribute(
      "label",
      `{${member(item, roles.title ?? roles.label ?? (frame.fields?.has("label") ? "label" : frame.key))}}`,
    );
    for (const role of ["start", "end", "allDay", "color", "resource"]) {
      const write = authored[role];
      const value =
        write && typeof write === "object" && "value" in write
          ? (write as { value: unknown }).value
          : write;
      if (roles[role]) {
        drop(role);
        attribute(role, `{${member(item, roles[role])}}`);
      } else if (!(typeof value === "string" && value.includes("{")))
        drop(role);
    }
  }

  /**
   * A node inside a render function as the rows show it (the resolver's row template): its literal
   * content writes are sample content (`{field}` ones read the row — a copy of an origin position the
   * position's own `{label}`: `catalogRowProps`), and a group item's text is the row's label (`keyRowItem`).
   */
  private rowView(node: NodeEntry | undefined): NodeEntry | undefined {
    const frame = this.rowFrames.at(-1);
    if (!node || !frame?.row) return node;
    const reader = this.doc.input.reader as never as CatalogReader;
    const standing =
      this.rowTemplate &&
      catalogRowStanding(
        reader,
        (id) => definitionTypeName(reader, id),
        node.id,
        this.rowTemplate.nodeId,
      );
    if (standing === "static") return node;
    // (A button in the row keeps its own texts — 사용자 결정 2026-12-29.)
    const control = standing === "control";
    const group = GROUP_REPEAT_ITEMS[this.doc.typeOf(node)];
    const groupText =
      group && this.rowTemplate?.nodeId === node.id
        ? ["Radio", "Checkbox", "Link"].includes(this.doc.typeOf(node))
          ? "children"
          : "label"
        : undefined;
    const props: Record<string, PropWrites[string]> = {
      ...catalogRowProps(
        reader.library,
        node,
        catalogSiteLanguage(reader),
        this.rowScope(frame, node),
        {
          ...(control ? { standing: "control" as const } : {}),
          ...(groupText ? { rowText: groupText } : {}),
        },
      ),
    };
    // (A cleared text is no attribute · text of the item's code.)
    for (const [key, write] of Object.entries(props))
      if (isRowContentKey(key) && write.kind === "set" && write.value === "")
        delete props[key];
    if (groupText && !props[groupText])
      props[groupText] = { kind: "set", value: `{${frame.label}}` } as never;
    return {
      ...node,
      props,
      descendantOverrides: node.descendantOverrides.map((override) =>
        !control && "props" in override && override.props
          ? {
              ...override,
              props: withoutSampleContent(override.props as PropWrites),
            }
          : override,
      ) as NodeEntry["descendantOverrides"],
    };
  }

  /**
   * Whose `{key}`s a node in the row reads (`catalogRowProps`): the component it stands in the content
   * of — the repeated item gives its own values and the row field its `{label}` is connected to.
   */
  private rowScope(frame: RowFrame, node: NodeEntry): CatalogRowScope {
    const reader = this.doc.input.reader as never as CatalogReader;
    const item = this.doc.node(this.rowTemplate?.nodeId ?? "");
    const definitionOf = (entry: NodeEntry) =>
      entry.definitionId.startsWith("lib:")
        ? reader.library.definitions.get(entry.definitionId as never)
        : undefined;
    let holder: NodeEntry | undefined;
    for (
      let at = reader.ownerOf?.(node.id);
      at && !holder;
      at = reader.ownerOf(at)
    ) {
      const entry = this.doc.node(at);
      if (!entry) break;
      if (definitionOf(entry)?.mode === "composite") holder = entry;
      if (at === item?.id) break;
    }
    const isItem = !!holder && holder.id === item?.id;
    const bindings: Record<string, AuthoredValue> = {};
    if (isItem && !frame.fields?.has("label"))
      bindings.label = `{${frame.label}}`;
    for (const [key, value] of Object.entries(
      (holder && definitionOf(holder)?.defaults) ?? {},
    ))
      if (!isItem || !isRowContentKey(key))
        bindings[key] = value as AuthoredValue;
    for (const [key, write] of Object.entries(
      isItem ? withoutSampleContent(holder!.props) : (holder?.props ?? {}),
    ))
      if (write.kind === "set" && !(isItem && write.value === ""))
        bindings[key] = write.value;
    return {
      item: item ? this.doc.typeOf(item) : "",
      ...(holder
        ? { component: { type: this.doc.typeOf(holder), bindings } }
        : {}),
    };
  }

  /**
   * The repeated item a list part writes as `items` + its render function: the part takes `items`
   * (`CODE_VIEW_ITEMS_HOSTS`), sits in a bound list, and its one item (besides the empty state) repeats over
   * the list's rows — not its own (①) or an outer row's (②).
   */
  private itemsShorthand(
    type: string,
    children: readonly string[],
    slots: readonly unknown[],
    text: unknown,
  ): string | undefined {
    const frame = this.rowFrames.at(-1);
    if (
      !frame ||
      frame.row ||
      !CODE_VIEW_ITEMS_HOSTS.has(type) ||
      slots.length ||
      text
    )
      return undefined;
    // (Not its empty state, nor a CardView's · Table's · Tree's ActionBar — S2 `renderActionBar`.)
    const items = children.filter((id) => {
      const child = this.doc.node(id);
      return (
        child &&
        this.doc.typeOf(child) !== "IllustratedMessage" &&
        !catalogIsLinkedActionBar(this.doc.typeOf(child), type)
      );
    });
    if (items.length !== 1) return undefined;
    const item = this.doc.node(items[0]!);
    if (!item?.repeat || (item.binding && item.binding.key === undefined))
      return undefined;
    return item.id;
  }

  /** The Select whose value shape (its SelectValue's nodes — S2 `renderValue`) holds `id`. */
  private valueShapeSelect(id: string): NodeEntry | undefined {
    const reader = this.doc.input.reader as unknown as {
      ownerOf?: (id: string) => string | undefined;
      library?: { templates: ReadonlyMap<string, { definitionId: string }> };
    };
    if (!reader.ownerOf) return undefined;
    const ownerOf = reader.ownerOf.bind(reader);
    const typeName = (definitionId: string) => {
      try {
        return definitionTypeName(
          this.doc.input.reader as never,
          definitionId as never,
        );
      } catch {
        return "";
      }
    };
    if (
      !catalogInSelectValue(
        id,
        (entry) => this.doc.get(entry),
        ownerOf,
        typeName as never,
        (templateId) =>
          (templateId.startsWith("lib:")
            ? reader.library?.templates.get(templateId)?.definitionId
            : this.doc.node(templateId)?.definitionId) as never,
      )
    )
      return undefined;
    for (let owner = ownerOf(id); owner; owner = ownerOf(owner)) {
      const entry = this.doc.node(owner);
      if (entry && this.doc.typeOf(entry) === "Select") return entry;
    }
    return undefined;
  }

  /**
   * A child: a repeated item (`repeat`) is its rows' render function — `<Collection items={…}>`
   * (`{rows.map(item => …)}` in a RAC group, which is no collection); the rest are nodes.
   */
  private writeChild(
    out: CodeWriter,
    id: string,
    row: string | undefined,
  ): void {
    const node = this.doc.node(id);
    const frame = node?.repeat ? this.repeatFrame(node) : undefined;
    if (!node || !frame || this.rowTemplate?.nodeId === id) {
      this.writeNode(out, id, row);
      return;
    }
    const type = this.doc.typeOf(node);
    out.start();
    const from = out.length;
    // (A Timeline's repeated item beside fixed ones: its rows mapped — the list is no RAC
    //  collection, so no `Collection`, ADR-335.)
    if (
      GROUP_REPEAT_ITEMS[type] ||
      type === "TimelineItem" ||
      frame.rows === "selectedItems"
    ) {
      out.write(`{${frame.rows}.map(`);
      this.writeRender(out, id, frame, id, true);
      out.write(")}");
    } else {
      this.useComponent("Collection", "Collection", "react-aria-components");
      out.write("<Collection ");
      const at = out.length;
      out.write(`items={${frame.rows}}`).anchor(at, {
        kind: "attribute",
        nodeId: id,
        name: "items",
        source: "items",
      });
      out.write(">").end().in();
      this.writeRender(out, id, frame, id);
      out.out().start().write("</Collection>");
    }
    out.anchor(from, { kind: "node", nodeId: id });
    out.end();
  }

  /** The rows a repeated item reads: its own (①), the outer row's child rows (②), the list's (③). */
  private repeatFrame(node: NodeEntry): RowFrame | undefined {
    if (node.binding && node.binding.key === undefined)
      return this.rowFrame(node.binding, this.boundRows(node, node.binding));
    // S2 체크리스트 §9.3 — a Select's value shape repeats over S2 `renderValue`'s `selectedItems`:
    // the Select's rows (its binding's fields), else its items (`id` · `label`).
    const select = this.valueShapeSelect(node.id);
    if (select)
      return select.binding && select.binding.key === undefined
        ? {
            ...this.rowFrame(select.binding, "selectedItems"),
            rows: "selectedItems",
          }
        : { rows: "selectedItems", key: "id", label: "label" };
    const outer = this.rowFrames.at(-1);
    if (outer?.row)
      return outer.children
        ? {
            rows: `${outer.row}.${outer.children}`,
            key: outer.key,
            label: outer.label,
            ...(outer.collectionId ? { collectionId: outer.collectionId } : {}),
          }
        : undefined;
    return outer;
  }

  /**
   * A repeated item's render function — `item => (<Item id={item.id} …>…</Item>)`, its body the
   * template tree with `{field}` read from `item` (ADR-310 §6). Written as the list's `rows` (one
   * span: the code view keeps it as written — 「왕복되지 않는 형태는 읽기 전용」, G6).
   */
  private writeRender(
    out: CodeWriter,
    id: string,
    frame: RowFrame,
    ownerId: string,
    inline = false,
  ): void {
    const node = this.doc.node(id)!;
    const type = this.doc.typeOf(node);
    // (A Tree's item renders its child rows with itself — a named function, the reference's.)
    const tree = type === "TreeItem" && !!frame.children && !inline;
    const body = out.fragment().in();
    if (tree) body.in();
    const saved = this.rowTemplate;
    this.rowTemplate = {
      nodeId: id,
      prop: frame.rows === "selectedItems" ? "" : rowKeyProp(type),
      code: frame.tree ? "item.key" : `item.${frame.key}`,
      ...(inline ? { mapped: true } : {}),
    };
    const row = frame.tree ? "item.value" : "item";
    this.rowFrames.push({ ...frame, row });
    this.writeNode(body, id, row);
    this.rowFrames.pop();
    this.rowTemplate = saved;
    const code = body.done().code;
    if (!inline) out.start();
    const at = out.length;
    const pad = "  ".repeat(out.depth);
    if (tree)
      out.write(
        `{function renderItem(item) {\n${pad}  return (\n${code}${pad}  );\n${pad}}}`,
      );
    else
      out.write(
        `${inline ? "" : "{"}item => (\n${code}${pad})${inline ? "" : "}"}`,
      );
    out.anchor(at, { kind: "rows", nodeId: ownerId });
    if (!inline) out.end();
  }

  /** A list's item component (undefined = not a collection — a keyed binding's container). */
  private itemType(type: string): string | undefined {
    // (ADR-310 Decision 7: the collection type table's `codeItems` rows.)
    return CODE_VIEW_ITEM_TYPES[type];
  }

  /** The rows a bound node shows: its view's, else the collection's (a key picks one). */
  private boundRows(node: NodeEntry, binding: DataBindingRef): string {
    // (ADR-341 Decision 4 — the choices of the field the binding names, as the document holds them.)
    if (binding.options) {
      const fieldId = binding.options.replace(/^data:field:/, "");
      const choices = fieldOptionsOf(
        this.doc
          .collection(binding.collectionId)
          ?.schema.find((field) => field.id === fieldId),
      );
      return literal(
        (choices?.options ?? []).map((option) => ({
          value: option.value,
          label: fieldOptionLabelText(option),
          ...(option.tone ? { tone: option.tone } : {}),
          ...(option.color ? { color: option.color } : {}),
          inactive: option.inactive === true,
        })),
      );
    }
    const view = binding.viewId
      ? this.views.get(binding.viewId)
      : binding.view
        ? this.views.get(node.id)
        : undefined;
    const rows = view?.byRow
      ? `${view.name}(${this.rowFrames.at(-1)?.row ?? "{}"})`
      : (view?.name ?? this.rowsOf(binding.collectionId));
    if (binding.key === undefined) return rows;
    const key = /^\{\{\s*([A-Za-z_$][\w$]*)\s*\}\}$/.exec(binding.key);
    const variable = key
      ? [...this.variables.values()].find(
          (entry) => entry.entry.name === key[1],
        )
      : undefined;
    const keyCode = variable ? variable.name : literal(binding.key);
    return `${rows}.find(row => row.id === ${keyCode})`;
  }

  /**
   * ADR-299 Decision 6 — a text node's `children`: plain text, or its runs with the marked ones as
   * `<span style={{…}}>` (the style object's keys are the range keys; a token is `token('<name>')`).
   */
  private childrenCode(
    text: string | RichText,
    row: string | undefined,
  ): string {
    if (typeof text === "string") return this.textCode(text, row);
    return text.runs
      .map((run) => {
        const inner = this.textCode(run.text, row);
        if (!run.marks) return inner;
        const style = Object.entries(run.marks)
          .map(([key, value]) => {
            const code = this.propCode(value as AuthoredValue, row);
            return code === undefined
              ? undefined
              : `${key}: ${code.replace(/^\{([\s\S]*)\}$/, "$1")}`;
          })
          .filter((entry): entry is string => entry !== undefined)
          .join(", ");
        return `<span style={{ ${style} }}>${inner}</span>`;
      })
      .join("");
  }

  /**
   * ADR-338 Decision 5 — a `{field}` token's read of the row: a stored `#<field id>` as that field's
   * key, a path through a reference as the conditions write it (`teams.find(…)?.name` — the code's
   * rows carry no reference cells).
   */
  private rowFieldCode(token: string, row: string): string {
    const collectionId = this.rowFrames.at(-1)?.collectionId;
    const steps = token.split(".");
    const [head, ...rest] = steps.map((step) => step.replace(/^#/, ""));
    if (collectionId) {
      const schema = this.doc.collection(collectionId)?.schema;
      const own = schema?.some((field) => field.key === token);
      const field = own ? undefined : resolveField(schema, head);
      const reference = fieldReferenceOf(field);
      if (field && reference && rest.length === 1) {
        const target = `${COLLECTION}${reference.collectionId}`;
        if (resolveField(this.doc.collection(target)?.schema, rest[0]))
          return this.fieldRead(
            collectionId,
            [field.id ?? field.key, rest[0]!],
            `${row}?`,
          );
      }
      // (ADR-341 — `{status.value}` · `{status.label}` on a scalar field are the shown-value
      //  suffixes, not a path: the code reads the stored value — the choice shapes are Phase 6's.)
      if (
        field &&
        rest.length === 1 &&
        (rest[0] === "value" || rest[0] === "label") &&
        field.type !== "object" &&
        field.type !== "array"
      )
        return member(`${row}?`, field.key);
      if (field)
        return [field.key, ...rest].reduce(
          (read, key, index) =>
            index === 0 && !/^[A-Za-z_$][\w$]*$/.test(key)
              ? `${read}.${member("", key)}`
              : member(read, key),
          `${row}?`,
        );
    }
    return `${row}?.${[head, ...rest].join(".")}`;
  }

  private textCode(text: string, row: string | undefined): string {
    const parts = text
      .split(
        /(\{\{\s*[A-Za-z_$][\w$.]*\s*\}\}|\{(?:#[\w-]+(?:\.#?[\w$-]+)*|[A-Za-z_$][\w$.]*)\})/,
      )
      .filter(Boolean);
    if (parts.length === 1 && !/^\{/.test(parts[0]!)) return parts[0]!;
    return `{\`${parts
      .map((part) => {
        const template = /^\{\{\s*([A-Za-z_$][\w$.]*)\s*\}\}$/.exec(part);
        if (template) {
          const [name, ...path] = template[1]!.split(".");
          const variable = [...this.variables.values()].find(
            (entry) => entry.entry.name === name,
          );
          return `\${${[variable?.name ?? name, ...path].join(".")}}`;
        }
        const field = /^\{(#?[\w$][\w$.#-]*)\}$/.exec(part);
        if (field && row)
          return `\${${this.rowFieldCode(field[1]!, row)} ?? ''}`;
        return part.replace(/`/g, "\\`");
      })
      .join("")}\`}`;
  }

  private propCode(
    value: AuthoredValue,
    row: string | undefined,
    prop = "",
  ): string | undefined {
    if (prop === "slot" && value === false) return "{null}";
    if (isPropWhen(value)) return `{${this.propWhen(value)}}`;
    if (isPropVar(value)) {
      const [id, ...path] = value.ref.slice(5).split(".");
      const variable = this.variables.get(id!);
      if (!variable) return undefined;
      const read = [variable.name, ...path].join(".");
      // A JSON array stays an array even when a key-list prop reads it. Only a scalar key
      // needs wrapping; changing the variable to a Set would discard repeated data values.
      const keyList =
        variable.selection ||
        (!path.length &&
          (variable.entry.valueType === "array" ||
            variable.entry.valueType === "selectionKeys"));
      return /Keys$/.test(prop) && !keyList ? `{[${read}]}` : `{${read}}`;
    }
    // S2 체크리스트 부록 D.3 — a ComboBox's filter as data: RAC's `defaultFilter` function made from it
    // (`filter("startsWith")` — `useFilter({sensitivity: "base"})`).
    if (
      prop === "defaultFilter" &&
      (value === "contains" || value === "startsWith")
    ) {
      this.import(CODE_VIEW_HELPERS_MODULE, "filter");
      return `{filter(${literal(value)})}`;
    }
    if (typeof value === "string") {
      const whole = /^\{\{\s*([A-Za-z_$][\w$]*)\s*\}\}$/.exec(value);
      if (whole) {
        const variable = [...this.variables.values()].find(
          (entry) => entry.entry.name === whole[1],
        );
        return `{${variable?.name ?? whole[1]}}`;
      }
      if (/\{\{|\{[A-Za-z_$#]/.test(value)) return this.textCode(value, row);
      return literal(value).replace(/^'(.*)'$/, '"$1"');
    }
    if (typeof value === "number" || typeof value === "boolean")
      return value === true ? "{true}" : `{${JSON.stringify(value)}}`;
    if (value && typeof value === "object" && "kind" in value) {
      // ADR-296 — a token prop: `token('<name>')` (the name → the token in `symbols.tokens`).
      const tokenId = (value as { tokenId?: string }).tokenId;
      if ((value as { kind: string }).kind !== "token" || !tokenId)
        return undefined;
      const name = this.tokenName(tokenId);
      this.tokenNames[name] = tokenId;
      this.import(CODE_VIEW_HELPERS_MODULE, "token");
      return `{token(${literal(name)})}`;
    }
    // S2 체크리스트 부록 D.3 — a field's validation rules: S2's `validate` function made from them
    // (`validationRules([...])` — the rules as data, read back as they are).
    if (prop === "validate" && catalogValidationRulesFit(value)) {
      this.import(CODE_VIEW_HELPERS_MODULE, "validationRules");
      return `{validationRules(${literal(value)})}`;
    }
    // S2 체크리스트 부록 D.3 — a date component's unavailable weekdays · dates: S2's
    // `isDateUnavailable` function made from them (`unavailableDates({...})`).
    if (prop === "isDateUnavailable" && catalogUnavailableDatesFit(value)) {
      this.import(CODE_VIEW_HELPERS_MODULE, "unavailableDates");
      return `{unavailableDates(${literal(value)})}`;
    }
    return `{${literal(value)}}`;
  }

  /** A token's name in the code (a project token's name, a library token's theme path). */
  private tokenName(tokenId: string): string {
    if (tokenId.startsWith("lib:token:")) {
      const token = this.doc.input.reader.library.tokens.get(tokenId as never);
      return token?.ref ? token.ref.slice(1, -1) : tokenId.slice(10);
    }
    const entry = this.doc.get(tokenId);
    return entry?.kind === "token" ? entry.name : tokenId;
  }

  /**
   * ADR-296 E9 (사용자 결정 7) — a When with several rules: each rule a named function (written
   * before `return`), the handler calls them in order — each rule runs on its own.
   */
  private namedHandlers(
    rules: readonly InteractionEntry[],
    node: NodeEntry,
    trigger: string,
    attributeName: string,
    named: VariableCode | undefined,
  ): string {
    const args = componentEventKeyOf(trigger)
      ? COMPONENT_EVENT_ARGS
      : (eventArgNames(trigger)[0] ?? []);
    const fields = eventArgsAreFields(trigger);
    const params = fields
      ? "e"
      : args.map((arg) => identifier(arg, "value")).join(", ");
    const base = `on${capital(this.nodeNames.get(node.id) ?? "node")}${attributeName.replace(/^on/, "")}`;
    const calls: string[] = [];
    if (named)
      calls.push(
        `${named.setter}(${identifier(args[0] ?? "value", "value")});`,
      );
    for (const rule of rules) {
      const name = this.names.take(base, "handler");
      const body = new CodeWriter();
      body.in().in();
      for (const action of rule.actions)
        this.writeAction(body, action, { node, trigger, fields, args });
      const isAsync = rule.actions.some(
        (action) =>
          action.opcode === "callEndpoint" ||
          action.opcode === "invokeCollectionAction",
      );
      this.handlerFns.push({
        name,
        ruleId: rule.id,
        code: `  ${isAsync ? "async " : ""}function ${name}(${params}) {\n${body.done().code}  }`,
      });
      calls.push(`${name}(${params});`);
    }
    return `(${params}) => { ${calls.join(" ")} }`;
  }

  /** A rule list on one When as the handler's code. */
  private handlerCode(
    rules: readonly InteractionEntry[],
    node: NodeEntry,
    trigger: string,
    controlled: VariableCode | undefined,
    named: VariableCode | undefined,
    depth: number,
  ): string {
    // (ADR-294 — a received component event gives its value.)
    const args = componentEventKeyOf(trigger)
      ? COMPONENT_EVENT_ARGS
      : (eventArgNames(trigger)[0] ?? []);
    const fields = eventArgsAreFields(trigger);
    const actions = rules.flatMap((rule) => rule.actions);
    // `onChange={setSearch}` — a single Set state of the event's first value.
    const first = actions[0];
    if (
      controlled &&
      actions.length === 1 &&
      !named &&
      (controlled.selection ||
        !(first?.opcode === "setState" && first.value === "!event.keys"))
    )
      return controlled.setter;
    if (
      actions.length === 1 &&
      actions[0]!.opcode === "setState" &&
      actions[0]!.op === "set" &&
      !named
    ) {
      const variable = this.variables.get(actions[0]!.variableId);
      const value = actions[0]!.value;
      if (
        variable &&
        typeof value === "string" &&
        new RegExp(`^!event\\.(value|${args[0] ?? "value"})$`).test(value) &&
        (variable.selection || !/keys$/.test(value))
      )
        return variable.setter;
    }
    const body = new CodeWriter();
    for (let level = 0; level <= depth; level += 1) body.in();
    const context = { node, trigger, fields, args };
    if (named) {
      const value = identifier(args[0] ?? "value", "value");
      body.line(
        `${named.setter}(${named.entry.valueType === "selectionKeys" ? `${value} === 'all' ? 'all' : [...${value}].map(String)` : value});`,
      );
    }
    for (const action of actions) this.writeAction(body, action, context);
    const params = fields
      ? "e"
      : args.length
        ? args.map((arg) => identifier(arg, "value")).join(", ")
        : "";
    const isAsync = actions.some(
      (action) =>
        action.opcode === "callEndpoint" ||
        action.opcode === "invokeCollectionAction",
    );
    const text = body.done().code;
    return `${isAsync ? "async " : ""}(${params}) => {\n${text}${"  ".repeat(depth)}}`;
  }
}

export type { Scalar };
