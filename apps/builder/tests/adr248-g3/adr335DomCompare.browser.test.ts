/**
 * ADR-335 G0 · G1 — 변경 전 · 후 DOM 대조 (breakdown §6). A family's Preview DOM (`renderCatalogDom`
 * — the product's DOM renderer, in Chrome) for the inputs where its contract can split, compared
 * with the DOM the implementation before the move wrote (`adr335-dom/<family>.json`, taken at the
 * Phase 0 start commit). The allowed difference of the structural move is `data-rac=""` alone
 * (`useRenderProps` writes it — ADR HC1), so it is stripped before the comparison, and the
 * attributes are compared in name order.
 *
 * Every run writes its DOM to `test-results/adr335-dom-<family>.json`. A missing baseline fails and
 * is not written by the test (it would pass on its own output next run): on the commit before the
 * family moves, that file is copied to the baseline by hand.
 *
 * Conditions: Chrome (`channel: chrome`, headless), viewport 1440×900, light theme, en-US.
 */
import { createElement } from "react";
import { I18nProvider } from "react-aria-components";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { commands } from "vitest/browser";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { CatalogRuntime } from "@/builder/catalogRuntime/controller";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { initCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { loadBuiltinFontsToSkia } from "@/builder/fonts/loadCustomFontsToSkia";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  CatalogGraph,
  ownedChildren,
} from "../../../../packages/shared/src/catalog/document/graph";
import {
  insertNodes,
  moveNodes,
  setFields,
} from "../../../../packages/shared/src/catalog/commands";
import {
  catalogPaginationPages,
  setPagination,
} from "../../../../packages/shared/src/catalog/commands/rowDisplay";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { catalogTimelineDateText } from "../../../../packages/shared/src/catalog/runtime/timelineDate";
import { RATING_STAR_GAP } from "../../../../packages/shared/src/catalog/rule/rating";
import type { NewId } from "../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogDocument,
  CatalogLibrary,
  NodeEntry,
  NodeId,
} from "../../../../packages/shared/src/catalog/document/types";

// (react-stately's Virtualizer reads `process.env.NODE_ENV` — a Gantt's Table is virtualized; the
//  app's build replaces it, this browser run has no `process`. Not "test": it would lay out every
//  row instead of the visible window, as the app does not.)
(globalThis as { process?: unknown }).process ??= {
  env: { NODE_ENV: "development" },
};
const PAGE = { width: 1440, height: 900 };
const LOCALE = "en-US";
const BASELINE_DIR = "tests/adr248-g3/adr335-dom";
const set = <T>(value: T) => ({ kind: "set" as const, value });
const BODY = "project:node:body";
let code: CatalogLibrary;

type Spec = {
  id: string;
  definitionId: string;
  props?: Record<string, unknown>;
  children?: Spec[];
  /** Entry fields beside the props (a Pagination's `pagesOf`). */
  entry?: Record<string, unknown>;
};
/** A paged list's page as the running Preview gives it (`rows.pages`) — absent = not connected. */
type Pages = { count?: number; page: number; size?: number };
type Fixture = {
  key: string;
  tree: Spec;
  pages?: Pages;
  /** Commands run on the root before the draw (ids from a counter — the DOM carries them). */
  prepare?: (root: CatalogCompositionRoot, newId: NewId) => void;
  /** The element compared, when not the family's root (`.react-aria-<root>`): a CSS selector. */
  root?: string;
  /**
   * Drawn as a running Preview draws it (a runtime with no rules · overrides — its state writes go
   * nowhere): the parts that run only there (a Resizable Handle's separator) are compared too.
   */
  running?: boolean;
};

function documentFor(tree: Spec): CatalogDocument {
  const projectId = "project:project:adr335-dom";
  const pageId = "project:page:adr335-dom";
  const entries: Record<string, unknown> = {};
  const add = (spec: Spec): string => {
    const children = (spec.children ?? []).map(add);
    entries[spec.id] = {
      kind: "node",
      id: spec.id,
      definitionId: spec.definitionId,
      children,
      props: Object.fromEntries(
        Object.entries(spec.props ?? {}).map(([key, value]) => [
          key,
          set(value),
        ]),
      ),
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...spec.entry,
    } as NodeEntry;
    return spec.id;
  };
  const top = add(tree);
  entries[BODY] = {
    kind: "node",
    id: BODY,
    definitionId: "lib:definition:type-body",
    children: [top],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: code.contractVersion,
    revision: 0,
    projectId,
    rootId: projectId,
    entries: {
      [projectId]: {
        kind: "project",
        id: projectId,
        name: "adr335",
        // (The site's language — unset, the library's texts follow `navigator.language`.)
        site: { lang: "en" },
        pageIds: [pageId],
        definitionIds: [],
        overrideIds: [],
        themeIds: [],
        tokenIds: [],
        stateVariableIds: [],
        interactionIds: [],
        assetIds: [],
      },
      [pageId]: {
        kind: "page",
        id: pageId,
        name: "Home",
        route: "/",
        children: [BODY],
      },
      ...entries,
    },
  } as unknown as CatalogDocument;
}

// ── Timeline (breakdown §6: orientation 둘 · position 전부 · status 전부 · 항목 0) ──
const STATUSES = [undefined, "completed", "current", "upcoming"] as const;
const timelineItems = (prefix: string): Spec[] =>
  STATUSES.map((status, index) => ({
    id: `project:node:${prefix}-i${index}`,
    definitionId: "lib:definition:origin-component-timelineitem",
    props: {
      id: `${prefix}-i${index}`,
      label: `Item ${index}`,
      ...(index % 2 ? { date: "2026-11-24" } : {}),
      ...(index === 2 ? { description: "Two approvals" } : {}),
      ...(status ? { status } : {}),
    },
  }));
const TIMELINE: Fixture[] = [
  ...(["vertical", "horizontal"] as const).flatMap((orientation) =>
    (["end", "start", "alternate"] as const).map((position) => ({
      key: `${orientation}-${position}`,
      tree: {
        id: "project:node:list",
        definitionId: "lib:definition:type-Timeline",
        props: { orientation, position },
        children: timelineItems(`${orientation}-${position}`),
      },
    })),
  ),
  {
    key: "size-S",
    tree: {
      id: "project:node:list",
      definitionId: "lib:definition:type-Timeline",
      props: { size: "S" },
      children: timelineItems("size-S"),
    },
  },
  {
    key: "empty",
    tree: {
      id: "project:node:list",
      definitionId: "lib:definition:type-Timeline",
      props: {},
      children: [],
    },
  },
];

// ── Nav (the Nav's route marks its Links: authored `selectedRoute` · unset · no match · a Link
//    under a frame · a nested Nav · the name — default · authored) ──
const navLinks = (prefix: string): Spec[] =>
  ["/", "/about", "/blog"].map((href, index) => ({
    id: `project:node:${prefix}-l${index}`,
    definitionId: "lib:definition:type-Link",
    props: { href, children: `Link ${index}` },
  }));
const navTree = (
  key: string,
  props: Record<string, unknown>,
  extra: Spec[] = [],
): Fixture => ({
  key,
  tree: {
    id: "project:node:nav",
    definitionId: "lib:definition:type-Nav",
    props,
    children: [...navLinks(key), ...extra],
  },
});
const NAV: Fixture[] = [
  navTree("route-unset", {}),
  navTree("route-about", { selectedRoute: "/about" }),
  navTree("route-none", { selectedRoute: "/missing" }),
  navTree("label", { "aria-label": "Main", size: "S" }),
  navTree("frame-and-nested", { selectedRoute: "/blog" }, [
    {
      id: "project:node:frame-and-nested-frame",
      definitionId: "lib:definition:type-frame",
      children: navLinks("frame-and-nested-in-frame"),
    },
    {
      id: "project:node:frame-and-nested-inner",
      definitionId: "lib:definition:type-Nav",
      props: { "aria-label": "Inner" },
      children: navLinks("frame-and-nested-inner"),
    },
  ]),
];

// ── Pagination (breakdown §6: first · last page · one page · gaps · 「Rows per page」 leading · not
//    connected · controls · a Pagination paging a list — its pages as the running Preview gives them).
//    Placed as the palette places it (`insertNodes` owns its slot contents) and connected with
//    `setPagination` (its first number repeats per page) — a raw entry would draw the sample. ──
const LIST = "project:node:paged-list" as NodeId;
const PAGINATION_ID = "project:node:pagination" as NodeId;
/** Its number group and the navigation frame around it (owned nodes once placed). */
function paginationParts(root: CatalogCompositionRoot) {
  const graph = root.runtime.graph;
  const group = catalogPaginationPages(graph as never, PAGINATION_ID)!;
  const frame = graph.ownerOf(group) as NodeId;
  const buttonOf = (key: string) =>
    (graph.getEntry(group) as NodeEntry).children.find((id) => {
      const entry = graph.getEntry(id as NodeId) as NodeEntry;
      const value = entry.props.id;
      return value?.kind === "set" && value.value === key;
    }) as NodeId;
  return { group, frame, buttonOf };
}
const actionButton = (id: string, key: string, label: string): NodeEntry =>
  ({
    kind: "node",
    id,
    definitionId: "lib:definition:origin-component-actionbutton",
    children: [],
    props: { id: set(key), label: set(label), isQuiet: set(true) },
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as unknown as NodeEntry;
type Edit = (root: CatalogCompositionRoot, newId: NewId) => void;
// (Inside it: a slot-less Button in its navigation frame — the default slot keeps it as it is.)
const plainButton: Edit = (root, newId) =>
  root.execute(
    insertNodes({
      parent: { kind: "node", id: paginationParts(root).frame },
      entries: [
        {
          kind: "node",
          id: "project:node:plain-button",
          definitionId: catalogPaletteDefinitionId(code, "Button"),
          children: [],
          props: { label: set("Help") },
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as unknown as NodeEntry,
      ],
      rootIds: ["project:node:plain-button" as NodeId],
      newId,
    }),
  );
// (An ActionButton in its number group whose key is no page — no slot of its table.)
const otherKey: Edit = (root, newId) =>
  root.execute(
    insertNodes({
      parent: { kind: "node", id: paginationParts(root).group },
      entries: [actionButton("project:node:other-key", "more", "More")],
      rootIds: ["project:node:other-key" as NodeId],
      newId,
    }),
  );
// (A page button moved out of its number group into the navigation frame.)
const movedOut =
  (key: string): Edit =>
  (root, newId) => {
    const parts = paginationParts(root);
    root.execute(
      moveNodes({
        ids: [parts.buttonOf(key)],
        parent: { kind: "node", id: parts.frame },
        newId,
      }),
    );
  };
const pagination = (
  key: string,
  props: Record<string, unknown>,
  pages?: Pages,
  edit?: Edit,
): Fixture => ({
  key,
  tree: { id: LIST, definitionId: "lib:definition:type-frame" },
  pages,
  prepare: (root, newId) => {
    root.execute(
      insertNodes({
        parent: { kind: "node", id: BODY as NodeId },
        entries: [
          {
            kind: "node",
            id: PAGINATION_ID,
            definitionId: "lib:definition:origin-component-pagination",
            children: [],
            props: Object.fromEntries(
              Object.entries(props).map(([name, value]) => [name, set(value)]),
            ),
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [PAGINATION_ID],
        newId,
      }),
    );
    if (pages) root.execute(setPagination(PAGINATION_ID, LIST));
    edit?.(root, newId);
  },
});
const PAGINATION: Fixture[] = [
  pagination("unconnected", {}),
  pagination("unconnected-simple", { controls: "simple" }),
  pagination("unconnected-icons-only", { controls: "iconsOnly" }),
  pagination("unconnected-rows-per-page", { showRowsPerPage: true }),
  pagination("unconnected-size-S", { size: "S" }),
  pagination("page-1-of-10", {}, { page: 1, count: 10, size: 10 }),
  pagination("page-5-of-10", {}, { page: 5, count: 10, size: 10 }),
  pagination("page-10-of-10", {}, { page: 10, count: 10, size: 10 }),
  pagination("page-1-of-1", {}, { page: 1, count: 1, size: 10 }),
  pagination("page-1-of-0", {}, { page: 1, count: 0, size: 10 }),
  pagination("page-3-of-4", {}, { page: 3, count: 4, size: 10 }),
  pagination("count-unknown", {}, { page: 2, size: 10 }),
  pagination(
    "rows-per-page-20",
    { showRowsPerPage: true },
    { page: 2, count: 13, size: 20 },
  ),
  pagination("range-5", { pageRange: 5 }, { page: 6, count: 20, size: 10 }),
  pagination("simple-connected", { controls: "simple" }, { page: 4, count: 9 }),
  pagination(
    "icons-only-connected",
    { controls: "iconsOnly" },
    { page: 4, count: 9 },
  ),
  pagination("unconnected-plain-button", {}, undefined, plainButton),
  pagination(
    "connected-plain-button",
    {},
    { page: 2, count: 5, size: 10 },
    plainButton,
  ),
  pagination("unconnected-other-key", {}, undefined, otherKey),
  pagination(
    "connected-other-key",
    {},
    { page: 2, count: 5, size: 10 },
    otherKey,
  ),
  pagination("unconnected-moved-out", {}, undefined, movedOut("2")),
  pagination(
    "connected-last-moved-out",
    {},
    { page: 2, count: 9, size: 10 },
    movedOut("last"),
  ),
];

// ── Rating (breakdown §6: 입력 · 표시 전용 (0.5 단위) · disabled · read-only · 값 0 — and the
//    rounding, the size · emphasis paint, the name · form name, a controlled value) ──
const rating = (key: string, props: Record<string, unknown>): Fixture => ({
  key,
  tree: {
    id: "project:node:rating",
    definitionId: "lib:definition:type-Rating",
    props,
  },
});
const RATING: Fixture[] = [
  rating("input-unset", {}),
  rating("input-0", { defaultValue: 0 }),
  rating("input-3", { defaultValue: 3 }),
  rating("input-2.5-rounds", { defaultValue: 2.5 }),
  rating("input-over", { defaultValue: 7 }),
  rating("input-controlled-4", { value: 4 }),
  rating("input-label-name", {
    label: "Quality",
    name: "quality",
    defaultValue: 1,
  }),
  rating("input-S-emphasized", {
    size: "S",
    isEmphasized: true,
    defaultValue: 4,
  }),
  rating("input-disabled", { isDisabled: true, defaultValue: 2 }),
  rating("read-only-0", { isReadOnly: true, defaultValue: 0 }),
  rating("read-only-3.5", { isReadOnly: true, defaultValue: 3.5 }),
  rating("read-only-2.3-halves", { isReadOnly: true, defaultValue: 2.3 }),
  rating("read-only-label", {
    isReadOnly: true,
    label: "Score",
    defaultValue: 5,
  }),
  rating("read-only-disabled", {
    isReadOnly: true,
    isDisabled: true,
    defaultValue: 1.5,
  }),
];

// ── Static leaf (breakdown §3.6 — Icon · Illustration · MeterValue · ProgressBarValue): Icon's names ·
//    sizes · stroke · authored box · HTML id · class (Illustration) · the slot and the necessity
//    indicator's role (a required field's label — included in the name and not), placed as the
//    palette places them; the value texts with an authored `whiteSpace`. ──
const HOST = "project:node:leaf-host" as NodeId;
const leaf = (
  key: string,
  type: string,
  props: Record<string, unknown>,
  root: string,
  fields: Record<string, unknown> = {},
): Fixture => ({
  key,
  tree: { id: HOST, definitionId: "lib:definition:type-frame" },
  root,
  prepare: (graphRoot, newId) =>
    graphRoot.execute(
      insertNodes({
        parent: { kind: "node", id: HOST },
        entries: [
          {
            kind: "node",
            id: "project:node:leaf",
            definitionId: catalogPaletteDefinitionId(code, type),
            children: [],
            props: Object.fromEntries(
              Object.entries(props).map(([name, value]) => [name, set(value)]),
            ),
            visual: {},
            sizing: {},
            descendantOverrides: [],
            ...fields,
          } as unknown as NodeEntry,
        ],
        rootIds: ["project:node:leaf" as NodeId],
        newId,
      }),
    ),
});
// ── FileUpload (Phase 2): the idle shell as the palette places it — default, disabled, transfer
//    options, preview on, an endpoint id, an authored HTML id · class. (The active branch comes only
//    with a file — its lazy module is outside this comparison.) ──
const FILE_UPLOAD_ROOT = ".react-aria-FileUpload";
const fileUpload = (key: string, props: Record<string, unknown>): Fixture =>
  leaf(key, "FileUpload", props, FILE_UPLOAD_ROOT);
const FILE_UPLOAD: Fixture[] = [
  fileUpload("default", {}),
  fileUpload("disabled", { isDisabled: true }),
  fileUpload("transfer-options", {
    chunkSize: 1024,
    parallelUploads: 3,
    autoProceed: false,
  }),
  fileUpload("preview-endpoint", {
    showPreview: true,
    endpoint: "endpoint-upload",
  }),
  leaf("html-id-class", "FileUpload", {}, FILE_UPLOAD_ROOT, {
    metadata: { htmlId: "uploader", className: "mine" },
  }),
];
// ── Toast (Phase 2): a placed Toast (the box on a page — `alert`) as its origin places it — each S2
//    variant (its icon; neutral has none), unset (the rule's default), an authored HTML id · class. ──
const TOAST_ROOT = ".react-aria-Toast";
const toast = (key: string, props: Record<string, unknown>): Fixture =>
  leaf(key, "Toast", props, TOAST_ROOT);
const TOAST: Fixture[] = [
  toast("default", {}),
  toast("neutral", { variant: "neutral" }),
  toast("info", { variant: "info" }),
  toast("positive", { variant: "positive" }),
  toast("negative", { variant: "negative" }),
  leaf("html-id-class", "Toast", {}, TOAST_ROOT, {
    metadata: { htmlId: "notice", className: "mine" },
  }),
];
// ── FilterBar (Phase 2): the bar as the palette places it (no list — a static render: chips from
//    the start conditions) — default, disabled, read-only, the builder variant, size, no clear
//    button, the start conditions (a condition, a comparison without a value, an off one, an 「or」
//    group), an authored HTML id · class. ──
const FILTER_BAR_ROOT = ".react-aria-FilterBar";
const filterBar = (key: string, props: Record<string, unknown>): Fixture =>
  leaf(key, "FilterBar", props, FILTER_BAR_ROOT);
const FILTER_START = {
  id: "filter-scope",
  op: "and",
  items: [
    { id: "c1", fields: [["data:field:name"]], op: "contains", value: "Bo" },
    { id: "c2", fields: [["data:field:status"]], op: "gte" },
    {
      id: "c3",
      fields: [["data:field:name"]],
      op: "equals",
      value: "x",
      enabled: false,
    },
    {
      id: "g1",
      op: "or",
      items: [
        { id: "c4", fields: [["data:field:name"]], op: "equals", value: "A" },
        { id: "c5", fields: [["data:field:name"]], op: "equals", value: "B" },
      ],
    },
  ],
};
const FILTER_BAR: Fixture[] = [
  filterBar("default", {}),
  filterBar("disabled", { isDisabled: true }),
  filterBar("read-only", { isReadOnly: true }),
  filterBar("builder", { variant: "builder" }),
  filterBar("size-S", { size: "S" }),
  filterBar("no-clear", { showClear: false }),
  filterBar("start-conditions", { defaultQuery: FILTER_START }),
  filterBar("start-disabled", {
    defaultQuery: FILTER_START,
    isDisabled: true,
  }),
  leaf("html-id-class", "FilterBar", {}, FILTER_BAR_ROOT, {
    metadata: { htmlId: "filters", className: "mine" },
  }),
];
/**
 * The move's one change: the bar's root takes the author's HTML id · class (before it the lazy
 * root's `Suspense` took them — dropped).
 */
const filterBarExpected = (key: string, before: string) =>
  key === "html-id-class"
    ? before.replace(
        'class="react-aria-FilterBar" data-rac=""',
        'class="react-aria-FilterBar mine" data-rac="" id="filters"',
      )
    : before;
// ── EventCalendar (Phase 2): the calendar as the palette places it (no list — a static render: its
//    events are its EventCalendarEvent nodes) — each view (the view group's key), read-only, the
//    agenda beside a time grid, the week from Monday, more events (all-day · timed · overlapping on
//    one day), an authored HTML id · class (the view is a template position — no id of its own). ──
const EVENT_CALENDAR_ROOT = ".react-aria-EventCalendar";
const LEAF = "project:node:leaf" as NodeId;
/** The placed calendar's owned header control by its RAC slot (the palette owns its parts). */
function eventCalendarControl(
  root: CatalogCompositionRoot,
  slot: "view" | "display" | "resources",
): NodeId {
  const graph = root.runtime.graph;
  const stack: NodeId[] = [LEAF];
  while (stack.length) {
    const entry = graph.getEntry(stack.shift()!) as NodeEntry;
    if (
      root
        .recordsOfSource(entry.id)
        .some((id) => root.domInputs.get(id)?.props.slot === slot)
    )
      return entry.id;
    stack.push(...ownedChildren(entry));
  }
  throw new Error(`no ${slot} control`);
}
/** A view as the header's three controls give it (ADR-336: period · display · resources). */
function pickEventCalendarView(root: CatalogCompositionRoot, view: string) {
  const write = (
    slot: "view" | "display" | "resources",
    props: Record<string, unknown>,
  ) =>
    root.execute(
      setFields({
        targets: [{ kind: "node", id: eventCalendarControl(root, slot) }],
        props,
      } as never),
    );
  if (view === "agenda")
    return write("display", { defaultSelectedKeys: set(["list"]) });
  write("view", { value: set(view === "resource" ? "day" : view) });
  if (view === "resource") write("resources", { isSelected: set(true) });
}
const eventNode = (id: string, props: Record<string, unknown>): NodeEntry =>
  ({
    kind: "node",
    id,
    definitionId: "lib:definition:type-EventCalendarEvent",
    children: [],
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [key, set(value)]),
    ),
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as unknown as NodeEntry;
const MORE_EVENTS = [
  eventNode("project:node:ev-all", {
    id: "all",
    label: "Offsite",
    start: "2026-11-24",
    end: "2026-11-25",
    allDay: true,
  }),
  eventNode("project:node:ev-a", {
    id: "a",
    label: "Review",
    start: "2026-11-24T09:00",
    end: "2026-11-24T11:00",
    color: "#e5484d",
  }),
  eventNode("project:node:ev-b", {
    id: "b",
    label: "Standup",
    start: "2026-11-24T10:00",
    end: "2026-11-24T10:30",
  }),
];
const eventCalendar = (
  key: string,
  props: Record<string, unknown>,
  options: {
    view?: string;
    events?: boolean;
    fields?: Record<string, unknown>;
  } = {},
): Fixture => {
  const place = leaf(
    key,
    "EventCalendar",
    { defaultDate: "2026-11-24", ...props },
    EVENT_CALENDAR_ROOT,
    options.fields,
  );
  return {
    ...place,
    prepare: (root, newId) => {
      place.prepare!(root, newId);
      if (options.events)
        root.execute(
          insertNodes({
            parent: { kind: "node", id: LEAF },
            entries: MORE_EVENTS,
            rootIds: MORE_EVENTS.map((entry) => entry.id as NodeId),
            newId,
          }),
        );
      if (options.view) pickEventCalendarView(root, options.view);
    },
  };
};
const EVENT_CALENDAR: Fixture[] = [
  eventCalendar("month", {}),
  eventCalendar("month-events", {}, { events: true }),
  eventCalendar("week", {}, { view: "week", events: true }),
  eventCalendar("day", {}, { view: "day", events: true }),
  eventCalendar("days", { daysInView: 3 }, { view: "days", events: true }),
  eventCalendar("resource", {}, { view: "resource", events: true }),
  eventCalendar("agenda", {}, { view: "agenda", events: true }),
  eventCalendar("read-only", { isReadOnly: true }, { events: true }),
  eventCalendar(
    "week-agenda",
    { showAgenda: true },
    { view: "week", events: true },
  ),
  eventCalendar("monday", { firstDayOfWeek: "mon" }),
  eventCalendar(
    "html-id-class",
    {},
    {
      fields: { metadata: { htmlId: "schedule", className: "mine" } },
    },
  ),
];
// ── Cascader (Phase 2): the closed field as the palette places it (its open list is lazy and drawn
//    only while open) — default, a value (path · leaf), several values, each mode, disabled, required
//    with a form name (the form value input), invalid with its message, help text, quiet, size, a
//    side label, no label (the button's own name), an authored HTML id · class, and the running
//    field (its form value · validation). ──
const CASCADER_ROOT = ".react-aria-Cascader";
const cascader = (
  key: string,
  props: Record<string, unknown>,
  running = false,
): Fixture => ({
  ...leaf(key, "Cascader", props, CASCADER_ROOT),
  running,
});
const CASCADER: Fixture[] = [
  cascader("default", {}),
  cascader("value-path", { defaultValue: "laptops" }),
  cascader("value-leaf", {
    defaultValue: "laptops",
    displayMode: "leaf",
    separator: " > ",
  }),
  cascader("multiple", {
    selectionMode: "multiple",
    defaultValue: ["laptops", "men"],
  }),
  cascader("columns", { mode: "columns" }),
  cascader("tree", { mode: "tree" }),
  cascader("disabled", { isDisabled: true, defaultValue: "laptops" }),
  cascader("required-named", { isRequired: true, name: "category" }),
  cascader("invalid", { isInvalid: true, errorMessage: "Pick a category." }),
  cascader("description", { description: "Where it is sold." }),
  cascader("quiet", { isQuiet: true }),
  cascader("size-S", { size: "S" }),
  cascader("side-label", { labelPosition: "side" }),
  cascader("no-label", { label: "", placeholder: "Pick one" }),
  leaf("html-id-class", "Cascader", {}, CASCADER_ROOT, {
    metadata: { htmlId: "category", className: "mine" },
  }),
  cascader("running", { defaultValue: "laptops" }, true),
  cascader(
    "running-required",
    { isRequired: true, name: "category", selectionMode: "multiple" },
    true,
  ),
];
/**
 * The move's one change: the field's root takes the author's HTML id · class (before it the field's
 * `Provider` element took them — dropped).
 */
const cascaderExpected = (key: string, before: string) =>
  key === "html-id-class"
    ? before.replace(
        'class="react-aria-Cascader" data-size="M"',
        'class="react-aria-Cascader mine" id="category" data-size="M"',
      )
    : before;
// ── Gantt (Phase 3): the Gantt as the palette places it (its sample tasks — a parent with
//    children, a milestone) — default, each scale, a later start, zoom, weekends · today off,
//    read-only, size, the Pill handle, an authored HTML id · class, and the running Gantt (its slots'
//    controller and its Table's timeline). ──
const GANTT_ROOT = ".react-aria-Gantt";
const gantt = (
  key: string,
  props: Record<string, unknown>,
  running?: boolean,
  fields?: Record<string, unknown>,
): Fixture => ({
  ...leaf(
    key,
    "Gantt",
    { defaultDate: "2026-12-07", ...props },
    GANTT_ROOT,
    fields,
  ),
  running,
});
const GANTT: Fixture[] = [
  gantt("default", {}),
  gantt("day", { defaultScale: "day" }),
  gantt("month", { defaultScale: "month" }),
  gantt("year", { defaultScale: "year" }),
  gantt("zoom", { defaultZoom: 2 }),
  gantt("no-weekends-today", { showWeekends: false, showToday: false }),
  gantt("read-only", { isReadOnly: true }),
  gantt("size-s", { size: "S" }),
  gantt("size-l", { size: "L" }),
  gantt("pill", { handleVariant: "pill" }),
  gantt("html-id-class", {}, false, {
    metadata: { htmlId: "plan", className: "mine" },
  }),
  gantt("running", {}, true),
  gantt("running-read-only", { isReadOnly: true }, true),
];
// ── Chart (Phase 3 — 사용자 결정 3: the root and its marks' listbox): a family each (cartesian bar ·
//    line, polar pie · radar, KPI gauge, network sankey, geo map) and the selection modes none ·
//    single · multiple, a legend toggle, an authored HTML id · class. ──
const CHART_ROOT = ".react-aria-Chart";
const chart = (
  key: string,
  props: Record<string, unknown>,
  fields?: Record<string, unknown>,
): Fixture => leaf(key, "Chart", props, CHART_ROOT, fields);
const CHART: Fixture[] = [
  chart("bar", {}),
  chart("bar-single", { selectionMode: "single" }),
  chart("bar-multiple", { selectionMode: "multiple" }),
  chart("line", { chartType: "line" }),
  chart("pie-single", { chartType: "pie", selectionMode: "single" }),
  chart("radar", { chartType: "radar" }),
  chart("gauge", { chartType: "gauge" }),
  chart("sankey-multiple", { chartType: "sankey", selectionMode: "multiple" }),
  chart("map", { chartType: "map" }),
  chart(
    "html-id-class",
    {},
    { metadata: { htmlId: "sales", className: "mine" } },
  ),
];
const ICON = ".react-aria-Icon";
const STATIC_LEAF: Fixture[] = [
  leaf("icon-default", "Icon", {}, ICON),
  ...(["XS", "S", "L", "XL"] as const).map((size) =>
    leaf(`icon-star-${size}`, "Icon", { iconName: "star", size }, ICON),
  ),
  leaf("icon-stroke-1", "Icon", { iconName: "check", strokeWidth: 1 }, ICON),
  leaf("icon-px-box", "Icon", { iconName: "heart" }, ICON, {
    sizing: { width: set(40), height: set(40) },
  }),
  leaf("icon-html-id", "Icon", { iconName: "bell" }, ICON, {
    metadata: { htmlId: "bell-icon", className: "mine" },
  }),
  leaf(
    "button-icon",
    "Button",
    { label: "Save", icon: "save" },
    ".react-aria-Button",
  ),
  leaf(
    "required-icon-indicator",
    "TextField",
    { label: "Name", isRequired: true, necessityIndicator: "icon" },
    ".react-aria-TextField",
  ),
  // (A Select's indicator is in its name — `role="img"` · `aria-label`, `presence.ts` include.)
  leaf(
    "required-icon-indicator-in-name",
    "Select",
    { label: "Fruit", isRequired: true, necessityIndicator: "icon" },
    ".react-aria-Select",
  ),
  leaf(
    "illustrated-message",
    "IllustratedMessage",
    {},
    ".react-aria-IllustratedMessage",
  ),
  leaf(
    "illustrated-message-L",
    "IllustratedMessage",
    { size: "L" },
    ".react-aria-IllustratedMessage",
  ),
  leaf(
    "meter-value",
    "Meter",
    { label: "Storage", value: 30 },
    ".react-aria-Meter",
  ),
  leaf(
    "meter-value-label",
    "Meter",
    { label: "Storage", value: 30, valueLabel: "30 of 100 GB" },
    ".react-aria-Meter",
  ),
  leaf(
    "progress-bar-value",
    "ProgressBar",
    { label: "Loading", value: 60 },
    ".react-aria-ProgressBar",
  ),
  leaf(
    "progress-bar-value-L",
    "ProgressBar",
    { label: "Loading", value: 60, size: "L", labelPosition: "side" },
    ".react-aria-ProgressBar",
  ),
];

// ── StepList (breakdown §6: 방향 둘 · 현재 · 완료 · 단계 1 개 · 중첩 Stepper — 「오류 단계」 는 상태 규칙에
//    없다: `stepListState.ts` 의 상태는 current · completed · incomplete 셋). Placed as the palette places
//    them (`insertNodes` — the Steps · panels are the placed list's owned nodes). ──
const STEP_HOST = '[data-catalog-id*="leaf-host"]';
const placed = (
  graphRoot: CatalogCompositionRoot,
  newId: NewId,
  parent: NodeId,
  id: string,
  type: string,
  props: Record<string, unknown> = {},
  fields: Record<string, unknown> = {},
) =>
  graphRoot.execute(
    insertNodes({
      parent: { kind: "node", id: parent },
      entries: [
        {
          kind: "node",
          id,
          definitionId: catalogPaletteDefinitionId(code, type),
          children: [],
          props: Object.fromEntries(
            Object.entries(props).map(([name, value]) => [name, set(value)]),
          ),
          visual: {},
          sizing: {},
          descendantOverrides: [],
          ...fields,
        } as unknown as NodeEntry,
      ],
      rootIds: [id as NodeId],
      newId,
    }),
  );
const stepList = (
  key: string,
  props: Record<string, unknown>,
  fields: Record<string, unknown> = {},
): Fixture => ({
  key,
  tree: { id: HOST, definitionId: "lib:definition:type-frame" },
  root: STEP_HOST,
  prepare: (graphRoot, newId) =>
    placed(
      graphRoot,
      newId,
      HOST,
      "project:node:steps",
      "StepList",
      props,
      fields,
    ),
});
/** A placed Stepper's first panel (an owned node once placed). */
function stepperPanel(graphRoot: CatalogCompositionRoot, stepper: string) {
  const graph = graphRoot.runtime.graph;
  const find = (id: string): string | undefined => {
    const entry = graph.getEntry(id as NodeId) as NodeEntry | undefined;
    if (!entry) return undefined;
    if (entry.definitionId === "lib:definition:type-StepPanel") return id;
    for (const child of ownedChildren(entry)) {
      const found = find(child);
      if (found) return found;
    }
    return undefined;
  };
  return find(stepper) as NodeId;
}
const STEP_LIST: Fixture[] = [
  stepList("horizontal", {}),
  stepList("vertical", { orientation: "vertical" }),
  stepList("S-emphasized", { size: "S", isEmphasized: true }),
  stepList("first-none-completed", {
    defaultSelectedKey: "step-1",
    defaultLastCompletedStep: "",
  }),
  stepList("all-completed", {
    defaultSelectedKey: "step-3",
    defaultLastCompletedStep: "step-3",
  }),
  stepList("list-disabled", { isDisabled: true }),
  stepList("read-only", { isReadOnly: true }),
  stepList("disabled-key", { disabledKeys: ["step-3"] }),
  stepList("free-navigation", { allowsFreeNavigation: true }),
  stepList("authored-name", {}, { metadata: { ariaLabel: "Checkout" } }),
  {
    key: "single-step",
    tree: {
      id: "project:node:steps",
      definitionId: "lib:definition:type-StepList",
      props: { defaultSelectedKey: "only" },
      children: [
        {
          id: "project:node:only-step",
          definitionId: "lib:definition:origin-component-step",
          props: { id: "only", label: "Only step" },
        },
      ],
    },
    root: ".react-aria-StepList",
  },
  // (An authored HTML id · class on the list and on a step.)
  {
    key: "html-id-class",
    tree: {
      id: "project:node:steps",
      definitionId: "lib:definition:type-StepList",
      props: { defaultSelectedKey: "one" },
      entry: { metadata: { htmlId: "steps", className: "mine" } },
      children: [
        {
          id: "project:node:step-one",
          definitionId: "lib:definition:origin-component-step",
          props: { id: "one", label: "One" },
          entry: { metadata: { htmlId: "first-step", className: "step-mine" } },
        },
        {
          id: "project:node:step-two",
          definitionId: "lib:definition:origin-component-step",
          props: { id: "two", label: "Two" },
        },
      ],
    },
    root: ".react-aria-StepList",
  },
  {
    key: "stepper",
    tree: { id: HOST, definitionId: "lib:definition:type-frame" },
    root: STEP_HOST,
    prepare: (graphRoot, newId) =>
      placed(graphRoot, newId, HOST, "project:node:stepper", "Stepper"),
  },
  {
    key: "stepper-nested",
    tree: { id: HOST, definitionId: "lib:definition:type-frame" },
    root: STEP_HOST,
    prepare: (graphRoot, newId) => {
      placed(graphRoot, newId, HOST, "project:node:stepper", "Stepper");
      placed(
        graphRoot,
        newId,
        stepperPanel(graphRoot, "project:node:stepper"),
        "project:node:inner-stepper",
        "Stepper",
      );
    },
  },
];

// ── Resizable (breakdown §6: 방향 둘 · 접힌 Panel · 끌 수 없는 Handle · Panel 3 개 · px 최소 크기).
//    The separator is a running Preview's (`running`) — a static render draws the line only. ──
const panel = (
  id: string,
  props: Record<string, unknown> = {},
  entry?: Record<string, unknown>,
  children?: Spec[],
): Spec => ({
  id: `project:node:${id}`,
  definitionId: "lib:definition:type-ResizablePanel",
  props,
  ...(entry ? { entry } : {}),
  ...(children ? { children } : {}),
});
const handle = (id: string, props: Record<string, unknown> = {}): Spec => ({
  id: `project:node:${id}`,
  definitionId: "lib:definition:type-ResizableHandle",
  props,
});
const split = (
  id: string,
  props: Record<string, unknown>,
  children: Spec[],
  entry?: Record<string, unknown>,
): Spec => ({
  id: `project:node:${id}`,
  definitionId: "lib:definition:type-ResizablePanelGroup",
  props,
  children,
  ...(entry ? { entry } : {}),
});
const resizable = (key: string, tree: Spec, running = true): Fixture => ({
  key,
  tree,
  running,
  root: ".react-aria-ResizablePanelGroup",
});
const pair = (props: Record<string, unknown> = {}) => [
  panel("one", { defaultSize: 30 }),
  handle("handle", props),
  panel("two"),
];
const RESIZABLE: Fixture[] = [
  {
    key: "palette-static",
    tree: { id: HOST, definitionId: "lib:definition:type-frame" },
    root: STEP_HOST,
    prepare: (graphRoot, newId) =>
      placed(
        graphRoot,
        newId,
        HOST,
        "project:node:split",
        "ResizablePanelGroup",
      ),
  },
  {
    key: "palette-running",
    tree: { id: HOST, definitionId: "lib:definition:type-frame" },
    root: STEP_HOST,
    running: true,
    prepare: (graphRoot, newId) =>
      placed(
        graphRoot,
        newId,
        HOST,
        "project:node:split",
        "ResizablePanelGroup",
      ),
  },
  resizable("horizontal-static", split("split", {}, pair()), false),
  resizable("horizontal", split("split", {}, pair())),
  resizable("vertical", split("split", { orientation: "vertical" }, pair())),
  resizable(
    "collapsed",
    split("split", {}, [
      panel("one", {
        defaultSize: 30,
        collapsible: true,
        collapsedSize: "10%",
        defaultCollapsed: true,
      }),
      handle("handle"),
      panel("two"),
    ]),
  ),
  resizable(
    "collapsed-static",
    split("split", {}, [
      panel("one", { collapsible: true, defaultCollapsed: true }),
      handle("handle"),
      panel("two"),
    ]),
    false,
  ),
  resizable("handle-disabled", split("split", {}, pair({ isDisabled: true }))),
  resizable("group-disabled", split("split", { isDisabled: true }, pair())),
  resizable(
    "panel-disabled",
    split("split", {}, [
      panel("one", { isDisabled: true }),
      handle("handle"),
      panel("two"),
    ]),
  ),
  resizable(
    "three-panels",
    split("split", {}, [
      panel("one", { defaultSize: 20 }),
      handle("handle"),
      panel("two"),
      handle("handle-2"),
      panel("three", { defaultSize: 30 }),
    ]),
  ),
  resizable(
    "px-min",
    split("split", {}, [
      panel("one", { minSize: "200px", maxSize: "70%" }),
      handle("handle"),
      panel("two", { minSize: "20" }),
    ]),
  ),
  resizable("pill", split("split", { handleVariant: "pill" }, pair())),
  resizable(
    "authored-label",
    split("split", {}, pair({ "aria-label": "Split" })),
  ),
  resizable(
    "html-id-class",
    split(
      "split",
      {},
      [
        panel("one", {}, { metadata: { htmlId: "left", className: "pane" } }),
        handle("handle"),
        panel("two"),
      ],
      { metadata: { htmlId: "split", className: "mine" } },
    ),
  ),
  // (An authored HTML id · class on a Handle — a static line and a running separator.)
  ...[false, true].map((running) =>
    resizable(
      running ? "handle-html-id-class" : "handle-html-id-class-static",
      split("split", {}, [
        panel("one"),
        {
          ...handle("handle"),
          entry: { metadata: { htmlId: "grip", className: "grip-mine" } },
        },
        panel("two"),
      ]),
      running,
    ),
  ),
  resizable(
    "nested",
    split("split", {}, [
      panel("one", { defaultSize: 40 }, undefined, [
        split("inner", { orientation: "vertical" }, [
          panel("inner-one"),
          handle("inner-handle"),
          panel("inner-two"),
        ]),
      ]),
      handle("handle"),
      panel("two"),
    ]),
  ),
];

/**
 * Timeline's change (required — 사용자 결정 7(c), the completeness table's 「날짜는 ISO 글자 그대로」):
 * a date `time` keeps its written `datetime`, its words are the site's language (the fixtures' `en`).
 */
function timelineExpected(key: string, before: string): string {
  const template = document.createElement("template");
  template.innerHTML = before;
  // (A list with no items carries RAC's `data-empty` — with no empty state child it stays an `ol`.)
  if (key === "empty")
    template.content
      .querySelector(".react-aria-Timeline")!
      .setAttribute("data-empty", "true");
  for (const time of template.content.querySelectorAll("time[datetime]"))
    time.textContent = catalogTimelineDateText(
      time.getAttribute("datetime")!,
      "en",
    );
  return template.innerHTML;
}
/** Rating's change from the move: its stars leave the accessibility tree (required — 사용자 결정 7(c), the completeness table's 「별 img 5 개」). */
function ratingExpected(before: string): string {
  const template = document.createElement("template");
  template.innerHTML = before;
  for (const star of template.content.querySelectorAll(".rating-star"))
    star.setAttribute("aria-hidden", "true");
  // (2026-12-30: the track's margin box is the star row — half a star past its end, `catalogRatingTrack`.)
  for (const track of template.content.querySelectorAll<HTMLElement>(
    ".rating-track",
  )) {
    const { paddingLeft } = track.style;
    track.style.paddingLeft = "";
    track.style.marginRight = `${Number.parseFloat(paddingLeft) - RATING_STAR_GAP}px`;
    track.style.paddingLeft = paddingLeft;
  }
  return template.innerHTML;
}
/**
 * StepList's change from the move: an authored HTML id · class reach the list and a step's class
 * (required — the old assembly dropped them); a step's `id` stays its key, no HTML id.
 */
function stepListExpected(key: string, before: string): string {
  if (key !== "html-id-class") return before;
  const template = document.createElement("template");
  template.innerHTML = before;
  const list = template.content.querySelector(".react-aria-StepList")!;
  list.setAttribute("id", "steps");
  list.setAttribute("class", "react-aria-StepList mine");
  template.content
    .querySelector('[data-catalog-id$="::project:node:step-one"]')!
    .setAttribute("class", "react-aria-Step step-mine");
  return template.innerHTML;
}
/**
 * e0254b4ad8 (2026-12-12): Gantt의 작성된 툴바는 한 줄이다. 기존 baseline의 나머지 DOM은
 * 고정하고 이 툴바의 nowrap만 반영한다. Chrome CSSOM은 row + nowrap을 flex-flow: row로 직렬화한다.
 */
function ganttExpected(before: string): string {
  const template = document.createElement("template");
  template.innerHTML = before;
  const toolbars = template.content.querySelectorAll<HTMLElement>(
    ".react-aria-Gantt > .react-aria-Toolbar",
  );
  expect(toolbars.length, "Gantt 원본의 머리 툴바 한 곳만 변환한다").toBe(1);
  toolbars[0]!.style.flexWrap = "nowrap";
  // (2027-01-01: 트리 칸의 이름은 `…` 로 줄이는 상자에 든다 — 펼침 단추 · 빈칸 뒤의 내용.)
  for (const cell of template.content.querySelectorAll(".table-tree-cell")) {
    const text = document.createElement("span");
    text.className = "table-tree-text";
    text.append(...[...cell.childNodes].slice(1));
    cell.append(text);
  }
  return template.innerHTML;
}
/**
 * RAC's generated ids (`react-aria-_r_…` — React `useId`, numbered by the calls before it in the
 * run: a component that adds a hook shifts every later family's) compared by their order.
 */
function withRacIdsInOrder(html: string): string {
  const ids = new Map<string, string>();
  // (React's own `useId` ids too — `_r_<n>_` counts every root drawn before: a family run after
  //  others gets other numbers.)
  // (And Recharts' clip-path ids — `recharts<n>-clip` counts every chart drawn before.)
  return html.replace(/(react-aria-)?_r_[0-9a-z]+_|recharts\d+-clip/g, (id) => {
    if (!ids.has(id)) ids.set(id, `react-aria-id${ids.size}`);
    return ids.get(id)!;
  });
}

/**
 * Pagination's changes from the move (breakdown §5 · completeness table): its buttons write the
 * `slot` they take from its `ButtonContext` (RAC `Button` writes `slot` — allowed), and a step the
 * page allows not is disabled (required: the baseline's step button gets RAC's disabled marks).
 */
const PAGINATION_DISABLED: Readonly<Record<string, readonly string[]>> = {
  "page-1-of-10": ["Previous"],
  "page-10-of-10": ["Next"],
  "page-1-of-1": ["Previous", "Next"],
  "page-1-of-0": ["Previous", "Next"],
};
function paginationExpected(key: string, before: string): string {
  const template = document.createElement("template");
  template.innerHTML = before;
  for (const word of PAGINATION_DISABLED[key] ?? []) {
    const button = [...template.content.querySelectorAll("button")].find(
      (element) => element.textContent?.trim() === word,
    );
    if (!button) throw new Error(`${key}: no ${word} button in the baseline`);
    button.removeAttribute("tabindex");
    button.setAttribute("disabled", "");
    button.setAttribute("data-disabled", "true");
  }
  return template.innerHTML;
}
function withoutButtonSlots(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  // (The buttons' only — an Icon's own `slot="icon"` stays compared.)
  for (const element of template.content.querySelectorAll("button[slot]"))
    element.removeAttribute("slot");
  return template.innerHTML;
}

/**
 * FileUpload's change from the move: an authored class no longer repeats the default class (the old
 * shell joined `react-aria-FileUpload` to a class the marker had already given it — RAC
 * `useRenderProps` takes the given class as it is).
 */
function fileUploadExpected(key: string, before: string): string {
  return key === "html-id-class"
    ? before.replace(
        'class="react-aria-FileUpload react-aria-FileUpload mine"',
        'class="react-aria-FileUpload mine"',
      )
    : before;
}

const FAMILIES: Record<
  string,
  {
    root: string;
    fixtures: Fixture[];
    /** The move's allowed · required changes: (fixture, before, now) → [expected, now]. */
    change?: (key: string, before: string, now: string) => [string, string];
    /**
     * The clock the family draws at (only `Date` faked): a Gantt's today line sits at the time of
     * day — unfixed, its baseline would change by the minute.
     */
    now?: string;
  }
> = {
  timeline: {
    root: "Timeline",
    fixtures: TIMELINE,
    change: (key, before, now) => [timelineExpected(key, before), now],
  },
  nav: { root: "Nav", fixtures: NAV },
  pagination: {
    root: "Pagination",
    fixtures: PAGINATION,
    change: (key, before, now) => [
      paginationExpected(key, before),
      withoutButtonSlots(now),
    ],
  },
  "static-leaf": { root: "Icon", fixtures: STATIC_LEAF },
  rating: {
    root: "Rating",
    fixtures: RATING,
    change: (_key, before, now) => [ratingExpected(before), now],
  },
  "step-list": {
    root: "StepList",
    fixtures: STEP_LIST,
    change: (key, before, now) => [stepListExpected(key, before), now],
  },
  resizable: { root: "ResizablePanelGroup", fixtures: RESIZABLE },
  toast: { root: "Toast", fixtures: TOAST },
  "event-calendar": {
    root: "EventCalendar",
    fixtures: EVENT_CALENDAR,
  },
  "filter-bar": {
    root: "FilterBar",
    fixtures: FILTER_BAR,
    change: (key, before, now) => [filterBarExpected(key, before), now],
  },
  cascader: {
    root: "Cascader",
    fixtures: CASCADER,
    change: (key, before, now) => [cascaderExpected(key, before), now],
  },
  // (Gantt · EventCalendar baselines retaken 2026-12-10: ADR-336 changed their header after the
  //  move, so they hold the DOM since then, not the pre-move one.)
  gantt: {
    root: "Gantt",
    fixtures: GANTT,
    now: "2026-12-08T09:00:00Z",
    change: (_key, before, now) => [ganttExpected(before), now],
  },
  chart: { root: "Chart", fixtures: CHART },
  "file-upload": {
    root: "FileUpload",
    fixtures: FILE_UPLOAD,
    change: (key, before, now) => [fileUploadExpected(key, before), now],
  },
};

beforeAll(async () => {
  const css = document.createElement("style");
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  await initEngineWasm();
  await initCanvasKit();
  await loadBuiltinFontsToSkia();
  code = await buildCodeCatalogLibrary();
});

/** Every element under `root`, and under the templates RAC keeps its hidden collections in. */
function normalizeWithin(root: DocumentFragment): void {
  for (const element of root.querySelectorAll("*")) {
    if (element.localName === "template")
      normalizeWithin((element as HTMLTemplateElement).content);
    element.removeAttribute("data-rac");
    // (2026-12-30: a control's own words start at the start edge — S2 Button `text-align: start`.)
    if (
      element.matches(".react-aria-Text, .react-aria-SelectValue") &&
      (element as HTMLElement).style.textAlign === "start"
    ) {
      (element as HTMLElement).style.textAlign = "";
      if (!element.getAttribute("style")) element.removeAttribute("style");
    }
    // (The declarations of an inline style the browser serialized do not overlap: their order is no meaning.)
    const style = (element as HTMLElement).style;
    if (style?.length) {
      const declarations = [...style]
        .map((name) => `${name}: ${style.getPropertyValue(name)}`)
        .sort();
      element.setAttribute("style", declarations.join("; "));
    }
    const attributes = [...element.attributes]
      .map((attribute) => [attribute.name, attribute.value] as const)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    for (const [name] of attributes) element.removeAttribute(name);
    for (const [name, value] of attributes) element.setAttribute(name, value);
  }
}

/**
 * The structural move's allowed difference (`useRenderProps`'s `data-rac=""`) taken out, and every
 * element's attributes in name order (attribute order carries no DOM meaning — the props spread
 * order of a component is not part of the contract).
 */
function normalize(html: string): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  template.innerHTML = withRacIdsInOrder(html);
  normalizeWithin(template.content);
  return template.innerHTML;
}

/** A running Preview's runtime with no rules · overrides; a state write goes nowhere. */
const RUNNING = {
  revisionOf: () => 0,
  handlersOf: () => ({}),
  overrideOf: () => undefined,
  setRuntimeProps: () => {},
  subscribe: () => () => {},
};

async function domOf(fixture: Fixture, rootType: string): Promise<string> {
  const runtime = new CatalogRuntime(
    new CatalogGraph(documentFor(fixture.tree), code),
    new CatalogStorage(indexedDB, `adr335-dom-${fixture.key}`),
  );
  const root = new CatalogCompositionRoot(
    runtime,
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    LOCALE,
    fixture.pages
      ? {
          // (The running Preview's page of the list — the Builder passes none.)
          rows: Object.assign(() => undefined, {
            pages: () => fixture.pages,
          }) as never,
        }
      : {},
  );
  let counter = 0;
  fixture.prepare?.(
    root,
    ((kind: string) => `project:${kind}:adr335-${++counter}`) as NewId,
  );
  const rootInput = [...root.canvasInputs.values()].find(
    (input) => input.parentId === "catalog:root",
  )!;
  const host = document.createElement("div");
  document.body.append(host);
  const reactRoot = createRoot(host);
  flushSync(() =>
    reactRoot.render(
      createElement(I18nProvider, {
        locale: LOCALE,
        children: renderCatalogDom(
          root,
          rootInput.id,
          fixture.running ? { runtime: RUNNING } : {},
        ),
      }),
    ),
  );
  // (Lazy parts — the Timeline's status word — settle before the read.)
  let html = "";
  // (A Chart's bars are drawn a few frames after its host — the read is settled once it stays the
  //  same for four reads, not two.)
  const settled = rootType === "Chart" ? 4 : 1;
  let same = 0;
  for (let attempt = 0; attempt < 40; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    const next =
      host.querySelector(fixture.root ?? `.react-aria-${rootType}`)
        ?.outerHTML ?? "<none>";
    // (A running Resizable Handle settles once its lazy separator has drawn.)
    const waiting =
      (fixture.running &&
        next.includes("data-resizable-handle") &&
        !next.includes('role="separator"')) ||
      // (A Chart settles once its lazy host has drawn — the first one waits for the chunk.)
      (rootType === "Chart" && next.includes("Loading…"));
    same = next === html && !waiting ? same + 1 : 0;
    if (same >= settled && attempt > 4) break;
    html = next;
  }
  if (rootType === "Gantt") {
    const toolbar = host.querySelector<HTMLElement>(
      ".react-aria-Gantt > .react-aria-Toolbar",
    )!;
    expect(getComputedStyle(toolbar).flexDirection, fixture.key).toBe("row");
    expect(getComputedStyle(toolbar).flexWrap, fixture.key).toBe("nowrap");
  }
  reactRoot.unmount();
  host.remove();
  return html;
}

describe("ADR-335 변경 전 · 후 DOM 대조", () => {
  for (const [family, { root, fixtures, change, now: clock }] of Object.entries(
    FAMILIES,
  )) {
    it(`${family} — DOM 이 변경 전과 같다 (data-rac 만 허용)`, async () => {
      const now: Record<string, string> = {};
      if (clock) {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(clock));
      }
      try {
        for (const fixture of fixtures)
          now[fixture.key] = await domOf(fixture, root);
      } finally {
        if (clock) vi.useRealTimers();
      }
      await commands.writeFile(
        `test-results/adr335-dom-${family}.json`,
        `${JSON.stringify(now, null, 1)}\n`,
      );
      const file = `${BASELINE_DIR}/${family}.json`;
      let before: Record<string, string> | undefined;
      try {
        before = JSON.parse(await commands.readFile(file));
      } catch {
        before = undefined;
      }
      // (A missing baseline is never written here — the test would pass on its own output the next
      //  run. The before arm is taken on the commit before the family moves: copy this run's
      //  `test-results/adr335-dom-<family>.json` to the baseline file by hand on that commit.)
      expect(
        before,
        `no baseline ${file} — on the commit before the move, copy test-results/adr335-dom-${family}.json`,
      ).toBeDefined();
      for (const fixture of fixtures) {
        const [expected, actual] = change
          ? change(fixture.key, before![fixture.key]!, now[fixture.key]!)
          : [before![fixture.key]!, now[fixture.key]!];
        expect(normalize(actual), fixture.key).toBe(normalize(expected));
      }
      // (Every fixture drew its root.)
      for (const fixture of fixtures)
        expect(now[fixture.key], fixture.key).not.toBe("<none>");
    });
  }

  // (Pagination's buttons take their slots: the step buttons `previous` · `next`, a page button
  //  `page-<n>` · `page-first` · `page-last` wherever it sits — in its number group or moved out to
  //  its frame — and only while it pages a list; a key no page is keeps the default slot.)
  it("pagination — each button's slot", async () => {
    const now: Record<string, string> = JSON.parse(
      await commands.readFile("test-results/adr335-dom-pagination.json"),
    );
    const slots = (key: string) => {
      const template = document.createElement("template");
      template.innerHTML = now[key]!;
      return [...template.content.querySelectorAll("button")].map(
        (button) =>
          `${button.textContent?.trim()}:${button.getAttribute("slot") ?? "-"}`,
      );
    };
    expect(slots("unconnected")).toEqual([
      "Previous:previous",
      "1:-",
      "2:-",
      "3:-",
      "10:-",
      "Next:next",
    ]);
    expect(slots("page-5-of-10")).toEqual([
      "Previous:previous",
      "1:page-first",
      "3:page-3",
      "4:page-4",
      "5:page-5",
      "6:page-6",
      "7:page-7",
      "10:page-last",
      "Next:next",
    ]);
    expect(slots("connected-other-key")).toContain("More:-");
    expect(slots("connected-plain-button")).toContain("Help:-");
    expect(slots("connected-last-moved-out")).toContain("9:page-last");
    expect(slots("count-unknown")).toEqual(["Previous:previous", "Next:next"]);
  });

  // (A mounted list, one item's record written after the first draw: the item re-renders alone —
  //  its status · marker must follow its record, not the list's first draw.)
  it("timeline — an item's status written after the draw reaches its li and marker", async () => {
    const fixture = TIMELINE[0]!;
    const runtime = new CatalogRuntime(
      new CatalogGraph(documentFor(fixture.tree), code),
      new CatalogStorage(indexedDB, "adr335-dom-incremental"),
    );
    const root = new CatalogCompositionRoot(
      runtime,
      createLayoutEngine(),
      PAGE,
      undefined,
      undefined,
      catalogTextMeasure,
      LOCALE,
    );
    const rootInput = [...root.canvasInputs.values()].find(
      (input) => input.parentId === "catalog:root",
    )!;
    const host = document.createElement("div");
    document.body.append(host);
    const reactRoot = createRoot(host);
    flushSync(() =>
      reactRoot.render(
        createElement(I18nProvider, {
          locale: LOCALE,
          children: renderCatalogDom(root, rootInput.id),
        }),
      ),
    );
    const itemNode = fixture.tree.children![1]!.id;
    const li = () =>
      [...host.querySelectorAll<HTMLElement>("li")].find((element) =>
        element.dataset.catalogId?.endsWith(`::${itemNode}`),
      )!;
    const settle = () => new Promise((resolve) => setTimeout(resolve, 300));
    await settle();
    expect(li().dataset.status).toBe("completed");
    const write = (props: Record<string, unknown>) =>
      root.execute(
        setFields({
          targets: [{ kind: "node", id: itemNode }],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [key, set(value)]),
          ),
        } as never),
      );
    // (The arm re-renders the item: its label follows.)
    write({ label: "Relabeled" });
    await settle();
    expect(li().textContent).toContain("Relabeled");
    const markerBefore =
      li().querySelector<HTMLElement>(".timeline-marker")!.style.background;
    write({ status: "upcoming" });
    await settle();
    expect(li().dataset.status).toBe("upcoming");
    expect(li().textContent).toContain("Upcoming");
    expect(
      li().querySelector<HTMLElement>(".timeline-marker")!.style.background,
    ).not.toBe(markerBefore);
    reactRoot.unmount();
    host.remove();
  });
});
