import { catalogAvatarCssSize } from "../document/avatarSizeValue";
import { docCounters } from "../docCounters";
import type { DefinitionId, TokenId, VisualField } from "../document/types";
import { manualBoxRule } from "../document/manualBoxRules";
import { catalogTokenValue } from "../document/themedToken";
import type { CatalogGraph } from "../document/graph";
import { catalogCrumbState } from "./boxModel";
import { installedThemeMapsRevision } from "./themeMaps";
import { activeComponentRulesTable } from "../designSystem/active";
import {
  catalogLocaleLineHeight,
  catalogTypographyLocale,
} from "./localeTypography";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";

/**
 * ADR-319 Phase 1 — the definition values a record resolves to (`catalogLibraryVisual` · its
 * authored difference · its owner-derived difference), kept per record object. They read the
 * record, the definition · tokens (the document revision), the root's color mode (one per root —
 * the memo is the root's) and, for a rule with locale typography (Label · SegmentedControlItem),
 * the locale its ancestors give it (`catalogTypographyLocale` — an ancestor input the record does
 * not carry: part of the key). Every token-map install has its own revision, even on the same root. Nothing else
 * — no rect, no other record: a size preview keeps every record but the dragged one, so their
 * values are read once per drag. A new input to these functions goes into the key too
 * (`.claude/rules/canvas-rendering.md`). Results are frozen — shared by every caller.
 */
type PaintMemo = {
  readonly graph: CatalogGraph;
  readonly revision: number;
  readonly themeRevision: number;
  readonly locale: string | undefined;
  library?: Readonly<Record<string, unknown>>;
  conditionalLibrary?: Readonly<Record<string, unknown>>;
  authored?: Readonly<Record<string, unknown>>;
  conditionalAuthored?: Readonly<Record<string, unknown>>;
  derived?: Readonly<Record<string, unknown>>;
};
const paintMemos = new WeakMap<
  CatalogCompositionRoot,
  WeakMap<CatalogConsumerNode, PaintMemo>
>();
let paintMemoBypass = 0;
/**
 * `read` with the memo off — every value computed again (the independent oracle of ADR-319 G1:
 * `catalogCanvasNodeData`). Nests.
 */
export function catalogWithoutPaintMemo<T>(read: () => T): T {
  paintMemoBypass += 1;
  try {
    return read();
  } finally {
    paintMemoBypass -= 1;
  }
}
type PaintReadContext = {
  readonly graph: CatalogGraph;
  readonly revision: number;
  readonly themeRevision: number;
};
/** These getters read one unchanged synchronous paint call, never another record's later call. */
function paintReadContext(root: CatalogCompositionRoot): PaintReadContext {
  const graph = root.runtime.graph;
  return {
    graph,
    revision: graph.revision,
    themeRevision: installedThemeMapsRevision(),
  };
}
function paintMemoOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  read: PaintReadContext,
): PaintMemo | undefined {
  if (paintMemoBypass > 0) return undefined;
  let memos = paintMemos.get(root);
  if (!memos) paintMemos.set(root, (memos = new WeakMap()));
  const { graph, revision, themeRevision } = read;
  const locale = activeComponentRulesTable()[root.typeOf(node)]
    ?.localeTypography
    ? typographyLocaleOf(root, node)
    : undefined;
  let memo = memos.get(node);
  if (
    !memo ||
    memo.graph !== graph ||
    memo.revision !== revision ||
    memo.themeRevision !== themeRevision ||
    memo.locale !== locale
  ) {
    memo = { graph, revision, themeRevision, locale };
    memos.set(node, memo);
  }
  return memo;
}
type LibraryEntries = readonly (readonly [string, unknown])[];
type LibraryReadMemo = {
  readonly graph: CatalogGraph;
  readonly revision: number;
  readonly themeRevision: number;
  readonly mode: "light" | "dark";
  readonly definitions: Map<
    DefinitionId,
    ReturnType<CatalogGraph["getDefinition"]>
  >;
  readonly entries: WeakMap<object, LibraryEntries>;
  readonly visualSources: WeakMap<object, LibraryEntries>;
  readonly restingPropKeys: WeakMap<object, readonly string[]>;
  readonly values: Map<
    TokenId,
    ReturnType<typeof catalogTokenValue> | undefined
  >;
};
const libraryReadMemos = new WeakMap<CatalogCompositionRoot, LibraryReadMemo>();
/** One synchronous visual pass uses the graph and installed token maps validated here. */
function libraryReadMemo(root: CatalogCompositionRoot, read: PaintReadContext) {
  if (paintMemoBypass > 0) return undefined;
  const { graph, revision, themeRevision } = read;
  let memo = libraryReadMemos.get(root);
  if (
    !memo ||
    memo.graph !== graph ||
    memo.revision !== revision ||
    memo.themeRevision !== themeRevision ||
    memo.mode !== root.colorMode
  ) {
    memo = {
      graph,
      revision,
      themeRevision,
      mode: root.colorMode,
      definitions: new Map(),
      entries: new WeakMap(),
      visualSources: new WeakMap(),
      restingPropKeys: new WeakMap(),
      values: new Map(),
    };
    libraryReadMemos.set(root, memo);
  }
  return memo;
}
const EMPTY_LIBRARY_ENTRIES: readonly never[] = [];
/** Library definitions are immutable at this graph revision; each selected source keeps its key order. */
function libraryEntries<T>(
  source: Readonly<Record<string, T>> | undefined,
  memo: LibraryReadMemo | undefined,
): readonly (readonly [string, T])[] {
  if (!source) return EMPTY_LIBRARY_ENTRIES;
  let entries = memo?.entries.get(source);
  if (!entries) {
    entries = Object.entries(source);
    memo?.entries.set(source, entries);
  }
  return entries as readonly (readonly [string, T])[];
}
const typographyLocaleOf = (
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
) =>
  catalogTypographyLocale(
    node,
    (id) => root.domInputs.get(id),
    root.typeOf,
    root.environmentLocale,
  );
const frozen = <T extends object>(value: T): Readonly<T> =>
  Object.freeze(value);

/**
 * Visual values a rule-backed node's definition declares for its current props (base visual and
 * the selected prop visual rules, tokens resolved). The executor treats any other resolved value
 * as an authored write layered on the rule.
 */
export function catalogLibraryVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  /**
   * Also the definition's resting conditional rules that match the node's props (a Button's
   * `fillStyle: outline` paint): what the generated sheet draws from the same `data-*` values.
   */
  conditional = false,
): Readonly<Record<string, unknown>> {
  return libraryVisualAt(root, node, conditional, paintReadContext(root));
}
function libraryVisualAt(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  conditional: boolean,
  read: PaintReadContext,
): Readonly<Record<string, unknown>> {
  const memo = paintMemoOf(root, node, read);
  const held = conditional ? memo?.conditionalLibrary : memo?.library;
  if (held) return held;
  const values = frozen(libraryVisualOf(root, node, conditional, read));
  if (memo) {
    if (conditional) memo.conditionalLibrary = values;
    else memo.library = values;
  }
  return values;
}
function libraryDefinition(
  graph: CatalogGraph,
  id: DefinitionId,
  memo: LibraryReadMemo | undefined,
) {
  if (memo?.definitions.has(id)) return memo.definitions.get(id);
  const definition = graph.getDefinition(id);
  memo?.definitions.set(id, definition);
  return definition;
}
function libraryVisualOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  conditional: boolean,
  read: PaintReadContext,
): Record<string, unknown> {
  if (process.env.NODE_ENV === "development")
    docCounters.libraryVisualCalls += 1;
  const graph = read.graph;
  const memo = libraryReadMemo(root, read);
  const definition = libraryDefinition(
    graph,
    node.definitionId as DefinitionId,
    memo,
  );
  const values: Record<string, unknown> = {};
  if (!definition) return values;
  // The resolver's token read (the root's color mode), so a definition value is never "authored".
  const tokenValue = (id: TokenId) => {
    if (memo?.values.has(id)) return memo.values.get(id);
    const token = graph.getToken(id);
    const value = token && catalogTokenValue(token, root.colorMode);
    memo?.values.set(id, value);
    return value;
  };
  const apply = (source: Readonly<Record<string, unknown>> | undefined) => {
    if (!source) return;
    let entries = memo?.visualSources.get(source);
    if (!entries) {
      entries = Object.entries(source).map(
        ([key, value]) =>
          [
            key,
            value && typeof value === "object" && "tokenId" in value
              ? tokenValue((value as { tokenId: TokenId }).tokenId)
              : value,
          ] as const,
      );
      memo?.visualSources.set(source, entries);
    }
    for (const [key, value] of entries) values[key] = value;
  };
  apply(definition.visual);
  if ("propVisualRules" in definition)
    for (const [prop, choices] of libraryEntries(
      definition.propVisualRules,
      memo,
    )) {
      const choice = node.props[prop];
      if (typeof choice === "string" || typeof choice === "number")
        apply(choices[String(choice)]);
    }
  if (conditional && "conditionalRules" in definition)
    for (const rule of definition.conditionalRules ?? [])
      if (
        rule.state === undefined &&
        libraryEntries(rule.when, memo).every(
          ([key, value]) => node.props[key] === value,
        )
      )
        apply(rule.visual);
  const type = node.ruleId ?? definition.name;
  if (type === "Avatar") {
    values.width = catalogAvatarCssSize(node.props.size);
    values.height = catalogAvatarCssSize(node.props.size);
  }
  const typographyRule = activeComponentRulesTable()[type];
  if (typographyRule?.localeTypography) {
    const lineHeight = catalogLocaleLineHeight(
      typographyRule,
      node.props.size,
      typographyLocaleOf(root, node),
      catalogHasExplicitVisual(root, node, "lineHeight"),
    );
    if (lineHeight !== undefined) values.lineHeight = lineHeight;
  }
  return values;
}

/**
 * The definition's resting conditional visuals a node's owner-derived values turn on but its own
 * props do not (a Button its ButtonGroup disables: the `isDisabled` dimming). The resolver reads
 * the authored props only; the DOM gets these from RAC's state (`[data-disabled]`).
 */
export function catalogDerivedConditionalVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): Readonly<Record<string, unknown>> {
  const derived = node.derivedProps;
  if (!derived) return EMPTY;
  const read = paintReadContext(root);
  const memo = paintMemoOf(root, node, read);
  if (memo?.derived) return memo.derived;
  const out = frozen(derivedConditionalVisualOf(root, node, derived, read));
  if (memo) memo.derived = out;
  return out;
}
const EMPTY: Readonly<Record<string, unknown>> = Object.freeze({});
function derivedConditionalVisualOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  derived: NonNullable<CatalogConsumerNode["derivedProps"]>,
  read: PaintReadContext,
): Record<string, unknown> {
  const memo = libraryReadMemo(root, read);
  if (memo) {
    const definition = libraryDefinition(
      read.graph,
      node.definitionId as DefinitionId,
      memo,
    );
    if (!definition) return {};
    const type = node.ruleId ?? definition.name;
    // Avatar sizing and locale typography also read outside the definition's prop selectors.
    if (
      type !== "Avatar" &&
      !activeComponentRulesTable()[type]?.localeTypography
    ) {
      let keys = memo.restingPropKeys.get(definition);
      if (!keys) {
        const selectors = new Set(
          "propVisualRules" in definition
            ? Object.keys(definition.propVisualRules ?? {})
            : [],
        );
        if ("conditionalRules" in definition) {
          for (const rule of definition.conditionalRules ?? [])
            if (rule.state === undefined)
              for (const key of Object.keys(rule.when ?? {}))
                selectors.add(key);
        }
        keys = [...selectors];
        memo.restingPropKeys.set(definition, keys);
      }
      if (
        !keys.some(
          (key) =>
            Object.hasOwn(derived, key) &&
            !Object.is(node.props[key], derived[key]),
        )
      )
        return {};
    }
  }
  const own = libraryVisualAt(root, node, true, read);
  const withDerived = libraryVisualAt(
    root,
    { ...node, props: { ...node.props, ...derived } },
    true,
    read,
  );
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(withDerived))
    if (!Object.is(own[key], value)) out[key] = value;
  return out;
}

/**
 * The definition's values an owner-derived prop turns on (`catalogDerivedConditionalVisual`) for
 * the keys the node does not author — what the generated sheet's `[data-*]` block draws under the
 * inline style (a field's own Button: its size's corner over the S2 pill, 2026-10-28). The Canvas
 * paint and the Styles panel's effective value read it; the record's `visual` keeps the definition
 * value (an authored write stays the difference from it).
 */
export function catalogDerivedRestVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): Record<string, unknown> {
  if (!node.derivedProps) return {};
  const derived = catalogDerivedConditionalVisual(root, node);
  const keys = Object.keys(derived);
  if (!keys.length) return {};
  const authored = catalogAuthoredVisual(root, node);
  // (ADR-315 Phase 4 — a pinned column's edge line stands over the side widths its Table's part
  //  rule gives a header cell: a part value reads as authored here, `manualBoxRules` Table —
  //  「bottom only」.)
  const edge = node.derivedProps.pinnedEdge !== undefined;
  // (ADR-315 Phase 6 — a merged Table's body Row: its line is its Cells', over the Table's part
  //  value for a body row's bottom line.)
  const cellLines = node.derivedProps.cellLines !== undefined;
  // (2026-12-05 — a Gantt's row without its line: its color over the Table's part value.)
  const rowLine = node.derivedProps.rowLine !== undefined;
  // (2026-12-04 — a Gantt's list column header: no line, over the Table's part value and the
  //  pinned edge — not over a width the cell is given otherwise. Judged on the record, so a
  //  breakpoint layer's width and a Styles preview count: a side whose value is not the Table's
  //  header part value is the author's. All four written at once stand for each side.)
  const listHeader = node.derivedProps.ganttListHeader !== undefined;
  const allSides = listHeader
    ? (authored.borderWidth ??
      (catalogHasExplicitVisual(root, node, "borderWidth")
        ? node.visual.borderWidth
        : undefined))
    : undefined;
  const listHeaderZero = (key: string): boolean =>
    allSides === undefined &&
    !catalogHasExplicitVisual(root, node, key as VisualField) &&
    (node.visual[key] === undefined ||
      tableHeaderPartWidths().get(key)?.has(Number(node.visual[key])) === true);
  return Object.fromEntries(
    keys
      .filter((key) =>
        listHeader && BORDER_WIDTH_KEYS.has(key)
          ? allSides !== undefined || listHeaderZero(key)
          : authored[key] === undefined ||
            (edge && PINNED_EDGE_WIDTH_KEYS.has(key)) ||
            (cellLines && key === "borderBottomWidth") ||
            (rowLine && key === "borderColor"),
      )
      .map((key) => [
        key,
        allSides !== undefined && BORDER_WIDTH_KEYS.has(key)
          ? allSides
          : derived[key],
      ]),
  );
}

let headerPartWidths: ReadonlyMap<string, ReadonlySet<number>> | undefined;
/** The side widths the Table's part rules give a header cell (`manualBoxRules` Table). */
function tableHeaderPartWidths(): ReadonlyMap<string, ReadonlySet<number>> {
  if (headerPartWidths) return headerPartWidths;
  const widths = new Map<string, Set<number>>();
  for (const part of manualBoxRule("Table")?.parts ?? [])
    if (part.childType === "Column" && part.via === "TableHeader")
      for (const [key, value] of Object.entries(part.visual))
        if (BORDER_WIDTH_KEYS.has(key) && typeof value === "number") {
          if (!widths.has(key)) widths.set(key, new Set());
          widths.get(key)!.add(value);
        }
  return (headerPartWidths = widths);
}
/**
 * How an owner-derived prop's rule `containerVariants` block reaches a node no generated sheet
 * draws for (Column · Cell · Row · CardPreview) — one place to classify a new one:
 * - `layout` — the node takes it as its own rest value: the DOM writes it inline
 *   (`domBinding.runtime.ts`) and it changes the box the engine lays out (`compositionRoot.ts` — a
 *   pinned column's edge · a merged row's line widths · a footer cell's bold). **Why (2026-11-25)**:
 *   the pinned edge was DOM-only — its 1px narrowed the DOM content box, not the Canvas's.
 * - `paint` — inline on the DOM, painted only (a card preview's corner).
 * - `sheet` — ADR-317 Phase 5: the Table sheet's `data-striped` · `data-stripe` blocks draw it,
 *   under the row's states — never inline, even on a node that writes its other derived blocks
 *   inline (a merged Table's Row · Cell). The Canvas paints it (`catalogDerivedRestVisual`).
 *   So does the Button sheet's `[aria-expanded]` paint: an inline one would outlive the open state.
 */
const DERIVED_VARIANT_DRAW: Readonly<
  Record<string, "layout" | "paint" | "sheet">
> = {
  pinnedEdge: "layout",
  ganttListHeader: "layout",
  cellLines: "layout",
  mergeLine: "layout",
  rowLine: "paint",
  inFooter: "layout",
  cardRadius: "paint",
  striped: "sheet",
  cellStripe: "sheet",
  reference: "paint",
  _overlayOpen: "sheet",
};
const derivedVariantEntries = Object.entries(DERIVED_VARIANT_DRAW);
/**
 * The rest values the DOM writes inline for `node`'s derived blocks (`catalogDerivedRestVisual`)
 * — its sheet-drawn ones (`DERIVED_VARIANT_DRAW` `sheet`) left out.
 */
export function catalogDerivedInlineVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): Record<string, unknown> {
  const derived = node.derivedProps;
  const sheet = (key: string) => DERIVED_VARIANT_DRAW[key] === "sheet";
  if (!derived || !Object.keys(derived).some(sheet))
    return catalogDerivedRestVisual(root, node);
  return catalogDerivedRestVisual(root, {
    ...node,
    derivedProps: Object.fromEntries(
      Object.entries(derived).filter(([key]) => !sheet(key)),
    ),
  });
}
/** Whether the Button rule's `field-button` block for `kind` sets a width · height. */
function catalogFieldButtonSetsBox(kind: unknown): boolean {
  if (typeof kind !== "string") return false;
  const styles =
    activeComponentRulesTable().Button.containerVariants?.["field-button"]?.[
      kind
    ]?.styles;
  return styles?.width !== undefined || styles?.height !== undefined;
}
/**
 * Whether `node` takes an own derived variant's rest value (`DERIVED_VARIANT_DRAW` `layout` ·
 * `paint`) — for its DOM · its layout (`layout` only).
 */
export function catalogTakesDerivedVariant(
  node: CatalogConsumerNode,
  use: "dom" | "layout",
): boolean {
  const derived = node.derivedProps;
  if (!derived) return false;
  // (A field button whose Button-rule `field-button` block sets a box — S2's `inputButton` square
  //  — lays out at that size, as the DOM's. The other field buttons — a Select's trigger ·
  //  Pagination · SearchField's clear — keep the Button's own box.)
  if (use === "layout" && catalogFieldButtonSetsBox(derived.fieldButton))
    return true;
  for (const [key, draw] of derivedVariantEntries)
    if (
      derived[key] &&
      draw !== "sheet" &&
      (use === "dom" || draw === "layout")
    )
      return true;
  return false;
}
const PINNED_EDGE_WIDTH_KEYS: ReadonlySet<string> = new Set([
  "borderRightWidth",
  "borderLeftWidth",
]);
const BORDER_WIDTH_KEYS: ReadonlySet<string> = new Set([
  "borderWidth",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
]);

/**
 * Resolved visual values of a rule-backed node that differ from what its definition declares:
 * the authored writes (project override, template, instance, path, state rules). The rule-backed
 * executors layer only these on the rule — Canvas as style overrides, DOM as inline style over
 * the generated class CSS.
 */
export function catalogAuthoredVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  conditional = false,
): Readonly<Record<string, unknown>> {
  const read = paintReadContext(root);
  const memo = paintMemoOf(root, node, read);
  const held = conditional ? memo?.conditionalAuthored : memo?.authored;
  if (held) return held;
  const library = libraryVisualAt(root, node, conditional, read);
  const authored: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node.visual))
    if (!Object.is(library[key], value)) authored[key] = value;
  // (A Link standing as a crumb's link: the crumb's state is over the resting color its part rule
  //  gives it — that one goes inline, over the sheet's `[data-current]` · `[data-disabled]`. What the
  //  document wrote on the Link stays, a value equal to the rule's too.)
  const crumb =
    root.typeOf(node) === "Link" && catalogCrumbState(node.derivedProps);
  if (crumb) {
    authored.color = catalogHasExplicitVisualAt(root, node, "color")
      ? node.visual.color
      : crumb.color;
    if (crumb.fontWeight !== undefined)
      authored.fontWeight = node.derivedProps?.fontWeight ?? crumb.fontWeight;
  }
  const out = frozen(authored);
  if (memo) {
    if (conditional) memo.conditionalAuthored = out;
    else memo.authored = out;
  }
  return out;
}

/** A color write equal to the library default is still an explicit Icon color choice. */
export function catalogHasAuthoredColor(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): boolean {
  return catalogHasAuthoredVisual(root, node, "color");
}

/** 기본값과 같은 명시적 저작값도 부모 context보다 우선한다. */
export function catalogHasAuthoredVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  key: VisualField,
): boolean {
  return (
    catalogAuthoredVisual(root, node)[key] !== undefined ||
    catalogHasExplicitVisual(root, node, key)
  );
}

/** Part defaults와 같은 값이라도 문서에 기록한 스타일은 runtime CSS보다 우선한다. */
export function catalogHasExplicitVisual(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  key: VisualField,
): boolean {
  const graph = root.runtime.graph;
  return (
    graph.getDefinitionOverride(node.definitionId as DefinitionId)?.visual?.[
      key
    ]?.kind === "set" ||
    [node.sourceId, ...(node.collapsedSourceIds ?? [])].some((id) => {
      const entry = graph.getEntry(id);
      const definitionId =
        entry?.kind === "node"
          ? entry.definitionId
          : graph.library.templates.get(id as `lib:template:${string}`)
              ?.definitionId;
      return (
        (entry?.kind === "node" && entry.visual[key]?.kind === "set") ||
        (!!definitionId &&
          graph.getDefinitionOverride(definitionId)?.visual?.[key]?.kind ===
            "set")
      );
    }) ||
    templatePositionWrites(root, node)?.visual?.[key]?.kind === "set"
  );
}

/**
 * `catalogHasExplicitVisual` at the root's breakpoint: the base writes, and the tablet · mobile layers
 * the breakpoint cascades through (the node's own `responsive`, its position patch's). A line written
 * on the mobile layer is the author's at mobile (Codex 종료 리뷰 2026-12-06).
 */
export function catalogHasExplicitVisualAt(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  key: VisualField,
): boolean {
  if (catalogHasExplicitVisual(root, node, key)) return true;
  const layers =
    root.breakpoint === "mobile"
      ? (["tablet", "mobile"] as const)
      : root.breakpoint === "tablet"
        ? (["tablet"] as const)
        : [];
  if (!layers.length) return false;
  const graph = root.runtime.graph;
  type Layered = {
    responsive?: Partial<
      Record<string, { visual?: Record<string, { kind: string } | undefined> }>
    >;
  };
  const written = (layered: Layered | undefined) =>
    layers.some(
      (bp) => layered?.responsive?.[bp]?.visual?.[key]?.kind === "set",
    );
  return (
    [node.sourceId, ...(node.collapsedSourceIds ?? [])].some((id) => {
      const entry = graph.getEntry(id);
      return entry?.kind === "node" && written(entry as unknown as Layered);
    }) || written(templatePositionWrites(root, node) as Layered | undefined)
  );
}

/** Explicit semantic writes retain precedence over a controller's Slot defaults. */
export function catalogHasAuthoredProp(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  key: string,
): boolean {
  const graph = root.runtime.graph;
  return (
    graph.getDefinitionOverride(node.definitionId as DefinitionId)?.defaults[
      key
    ]?.kind === "set" ||
    [node.sourceId, ...(node.collapsedSourceIds ?? [])].some((id) => {
      const entry = graph.getEntry(id);
      if (entry?.kind === "node" && entry.props[key]?.kind === "set")
        return true;
      const template = graph.library.templates.get(
        id as `lib:template:${string}`,
      );
      // Origin root literals are palette defaults. An instance or Library override above
      // is the authored write; a child template's explicit literal remains its own value.
      const originDefault = [...graph.library.definitions.values()].some(
        (definition) => definition.templateRootId === id,
      );
      const value = originDefault ? undefined : template?.props[key];
      return (
        value !== undefined &&
        !(typeof value === "string" && /^\{[^{}]+\}$/.test(value))
      );
    }) ||
    templatePositionWrites(root, node)?.props?.[key]?.kind === "set"
  );
}

/**
 * ADR-276 — the own writes of a template position (a Button's `__icon` · `__label`): the patch the
 * nearest owning instance on the record's path holds at that position (`descendantOverrides`,
 * outermost owner first — ADR-260 Decision 11). None for an owned node or an unpatched position.
 */
/**
 * Whether the instance wrote `key` in a template position's sizing (a px width · height on a part
 * of a placed original — its `descendantOverrides` patch).
 */
export function catalogHasExplicitTemplateSizing(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  key: string,
): boolean {
  return templatePositionWrites(root, node)?.sizing?.[key]?.kind === "set";
}

function templatePositionWrites(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
):
  | {
      visual?: Record<string, { kind: string }>;
      props?: Record<string, { kind: string }>;
      sizing?: Record<string, { kind: string }>;
    }
  | undefined {
  if (!node.sourceId.startsWith("lib:template:")) return undefined;
  const owners = node.instancePath.filter((id) => !id.startsWith("lib:"));
  for (let index = owners.length - 1; index >= 0; index -= 1) {
    const owner = root.runtime.graph.getEntry(owners[index]!);
    if (owner?.kind !== "node") continue;
    const tail = node.instancePath.slice(
      node.instancePath.lastIndexOf(owner.id),
    );
    const found = owner.descendantOverrides.find(
      (item) =>
        item.kind !== "replace" &&
        item.address.templatePath[item.address.templatePath.length - 1] ===
          node.sourceId &&
        item.address.instances.length <= tail.length &&
        item.address.instances.every((id, at) => id === tail[at]),
    );
    if (found && found.kind !== "replace")
      return found as {
        visual?: Record<string, { kind: string }>;
        props?: Record<string, { kind: string }>;
        sizing?: Record<string, { kind: string }>;
      };
  }
  return undefined;
}

/**
 * Resolved layout declarations that differ from the definition's own (template/instance authored
 * layout): the DOM executors inline these over the generated class CSS, as the Rust input reads
 * the whole resolved layout.
 */
export function catalogAuthoredLayout(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  /**
   * Keys the author wrote over a rule that stands between the definition and the node (an owner's
   * part rule): these stay even where the written value equals the definition's own.
   */
  overRule?: ReadonlySet<string>,
): Record<string, string> {
  const definition = root.runtime.graph.getDefinition(
    node.definitionId as DefinitionId,
  );
  const library: Readonly<Record<string, string>> =
    (definition && "layout" in definition ? definition.layout : undefined) ??
    {};
  const authored: Record<string, string> = {};
  // (`overRule`: a SelectBox's `justify-content: center` written over its group's horizontal
  //  `flex-start` is the definition's own value, and without it inline the sheet's block won.)
  for (const [key, value] of Object.entries(node.layout))
    if (library[key] !== value || overRule?.has(key)) authored[key] = value;
  return authored;
}
