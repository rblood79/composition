import fc from "fast-check";
import {
  insertNodes,
  moveNodes,
  removeTargets,
  renameNode,
  setFields,
} from "../../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../../packages/shared/src/catalog/document/graph";
import type {
  BreakpointName,
  CatalogLibrary,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { CANVAS_VIEWPORT } from "../../../../../../../packages/shared/src/catalog/runtime/canvasBreakpoints";
import type { LayoutEngineAPI } from "../../../workspace/canvas/wasm-bindings/layoutBridge";
import {
  EMPTY_SLOT_MIN_HEIGHT,
  LAYOUT_PRESETS,
  PRESET_ORDER,
} from "../../../panels/properties/editors/LayoutPresetSelector/presetDefinitions";

import { catalogParentOfNode } from "../../insertParent";
import {
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
  catalogPresetLeftovers,
} from "../../layoutPreset";
import { catalogNewLayoutCommand } from "../../layouts";
import {
  catalogPageCommands,
  catalogPageLayoutSlots,
} from "../../pageSettings";
import { newCatalogProjectDocument } from "../../project";
import type { CatalogStorage } from "../../storage";
import { catalogAuthoredValues, catalogStyleWritesOf } from "../../styleFields";
import {
  CatalogWorkspace,
  type CatalogWorkspaceOptions,
} from "../../workspace";

/**
 * 레이아웃 프리셋 「재배치」 의 경우 표 (`.claude/rules/review-loop-closure.md` §7) 를 무작위 시험으로
 * 돌리는 틀. 표 전문은 `layoutPresetRearrange.property.test.ts` 머리말에 있다 — 여기는 입력 축
 * (`presetScenario`) 과 한 경우를 실제 workspace 에서 실행하며 불변식을 재는 `runPresetScenario` 다.
 * Node (엔진 wasm) 와 브라우저 (Canvas ↔ 실제 DOM) 시험이 같은 경우를 쓴다.
 */

const SCENARIO_BREAKPOINTS = ["desktop", "tablet", "mobile"] as const;
export type PresetMode = "rearrange" | "replace" | "merge";

/** A3 — 프리셋이 만든 Slot 하나에 작성자가 해 둔 것. */
const SLOT_CONTENTS = [
  "asPreset",
  "element",
  "innerOnly",
  "innerElement",
  "alignedElements",
  "paint",
  "variable",
  "event",
  "pointed",
  "pageFill",
  "innerPreset",
] as const;
export type SlotContent = (typeof SLOT_CONTENTS)[number];

/** A4 — Slot 이 아닌 본문 직속 요소. */
export interface LooseSpec {
  /** `append` = 자리를 지정하지 않음 (팔레트 · 붙여 넣기), `end` = 맨 끝을 지정함 (끌어 놓기). */
  at: "first" | "beforeMain" | "afterMain" | "end" | "append";
  width: "auto" | "fixed" | "full";
  height: number;
  absolute: boolean;
}
/** A8 — 작성자가 직접 바꾼 배치. */
export type AuthorChange =
  | "none"
  | "tracks"
  | "evenTracks"
  | "mainMoved"
  | "reordered"
  | "panelTracks"
  | "mainHeight"
  | "mainHeightMobile"
  | "mainHeightFull"
  | "mainMinScreen";
/** A7 — 적용 뒤 본문에서 하는 조작. */
export type AfterOp =
  | { kind: "add"; loose: LooseSpec }
  | { kind: "move"; which: number; to: LooseSpec["at"] | "intoMain" }
  | { kind: "delete"; which: number }
  | { kind: "over"; which: number };

export interface PresetScenario {
  /** A1 — 바꾸기 전 · 후 프리셋. */
  from: string;
  to: string;
  /** A5 */
  mode: PresetMode;
  /** `from` 의 i 번째 Slot 의 내용 (프리셋의 Slot 은 많아야 7 개). */
  slots: SlotContent[];
  loose: LooseSpec[];
  authorBefore: AuthorChange;
  /** A6 — 자리 없는 Slot 마다: 0 = 따로 유지, k = 고를 수 있는 k 번째 Slot 으로 옮김. */
  leftover: number[];
  authorAfter: AuthorChange;
  after: AfterOp[];
}

const looseSpec: fc.Arbitrary<LooseSpec> = fc.record({
  at: fc.constantFrom("first", "beforeMain", "afterMain", "end", "append"),
  width: fc.constantFrom("auto", "fixed", "full"),
  // (800 은 화면 한 장에 가까운 큰 요소 — 카드 + 테이블.)
  height: fc.constantFrom(24, 40, 800),
  absolute: fc.constant(false),
});
const absoluteLoose: fc.Arbitrary<LooseSpec> = looseSpec.map((spec) => ({
  ...spec,
  absolute: true,
}));
const anyLoose = fc.oneof(
  { weight: 5, arbitrary: looseSpec },
  { weight: 1, arbitrary: absoluteLoose },
);
const authorChange: fc.Arbitrary<AuthorChange> = fc.oneof(
  { weight: 5, arbitrary: fc.constant<AuthorChange>("none") },
  {
    weight: 1,
    arbitrary: fc.constantFrom<AuthorChange>(
      "tracks",
      "evenTracks",
      "mainMoved",
      "reordered",
      "panelTracks",
      "mainHeight",
      "mainHeightMobile",
      "mainHeightFull",
      "mainMinScreen",
    ),
  },
);
const afterOp: fc.Arbitrary<AfterOp> = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("add" as const),
      loose: anyLoose,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("move" as const),
      which: fc.nat(3),
      to: fc.constantFrom(
        "first",
        "beforeMain",
        "afterMain",
        "end",
        "append",
        "intoMain",
      ),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("delete" as const),
      which: fc.nat(3),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("over" as const),
      which: fc.nat(3),
    }),
  },
);

/** The input axes of the table. `pair` fixes A1 (a sweep over every pair). */
export function presetScenario(pair?: {
  from: string;
  to: string;
}): fc.Arbitrary<PresetScenario> {
  return fc.record({
    from: pair ? fc.constant(pair.from) : fc.constantFrom(...PRESET_ORDER),
    to: pair ? fc.constant(pair.to) : fc.constantFrom(...PRESET_ORDER),
    mode: fc.oneof(
      { weight: 6, arbitrary: fc.constant<PresetMode>("rearrange") },
      { weight: 1, arbitrary: fc.constant<PresetMode>("replace") },
      { weight: 1, arbitrary: fc.constant<PresetMode>("merge") },
    ),
    slots: fc.array(
      fc.oneof(
        { weight: 3, arbitrary: fc.constant<SlotContent>("asPreset") },
        { weight: 7, arbitrary: fc.constantFrom(...SLOT_CONTENTS) },
      ),
      { minLength: 7, maxLength: 7 },
    ),
    loose: fc.array(anyLoose, { maxLength: 3 }),
    authorBefore: authorChange,
    leftover: fc.array(fc.nat(3), { minLength: 7, maxLength: 7 }),
    authorAfter: authorChange,
    after: fc.array(afterOp, { maxLength: 3 }),
  });
}

/**
 * A document value in one spelling: keys in order, no absent field (`undefined`, or a group left
 * empty — an entry put back by Undo has the same fields in another order), track lists on one line.
 */
const sorted = (value: unknown): unknown => {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== "object") return value;
  const fields = Object.entries(value)
    .map(([key, item]) => [key, sorted(item)] as const)
    .filter(
      ([, item]) =>
        item !== undefined &&
        !(
          item &&
          typeof item === "object" &&
          !Array.isArray(item) &&
          !Object.keys(item).length
        ),
    )
    .sort(([left], [right]) => (left < right ? -1 : 1));
  return Object.fromEntries(fields);
};

const FRAME = "lib:definition:type-frame";
const BUTTON = "lib:definition:origin-component-button";
const SIDE_PANEL = "lib:definition:origin-component-sidenavpanel";
const PAINT = "#ff0000";
/** The height the author gives the content area (A8 `mainHeight…`). */
const AUTHOR_HEIGHT = 500;
const MAIN_HEIGHTS: Partial<
  Record<
    AuthorChange,
    {
      key: "height" | "minHeight";
      value: string | number;
      /** The widths it is that high at (another one keeps the preset's). */
      at?: readonly BreakpointName[];
      layer?: "mobile";
    }
  >
> = {
  mainHeight: { key: "height", value: AUTHOR_HEIGHT, at: SCENARIO_BREAKPOINTS },
  mainHeightMobile: {
    key: "height",
    value: AUTHOR_HEIGHT,
    at: ["mobile"],
    layer: "mobile",
  },
  // (What the slot fills anyway · the value the panel starts `vh` with, which the preset writes too.)
  mainHeightFull: { key: "height", value: "100%" },
  mainMinScreen: { key: "minHeight", value: "100vh" },
};
/** Presets whose `main` is one card of a grid (an `auto` row), not what fills the frame. */
const MAIN_IS_A_CARD = ["content-dashboard", "content-settings"];
const EPSILON = 0.5;
type Box = { x: number; y: number; width: number; height: number };

export interface PresetScenarioHost {
  library: CatalogLibrary;
  engine: LayoutEngineAPI;
  storage: () => CatalogStorage;
  /** The browser run: the real text measure and theme, as the Canvas has them. */
  workspace?: Partial<CatalogWorkspaceOptions>;
}

/** One layout (a new project's first, with the Single preset) shown on the Canvas. */
export function openPresetLayout(host: PresetScenarioHost) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:preset-table" as EntryId<"project">,
        name: "Preset table",
      }),
      host.library,
    ),
    host.storage(),
    {
      engine: host.engine,
      viewport: CANVAS_VIEWPORT.desktop,
      viewportOf: (breakpoint) => CANVAS_VIEWPORT[breakpoint],
      autosaveSchedule: () => {},
      ...host.workspace,
    },
  );
  workspace.execute(catalogNewLayoutCommand("Layout", workspace.newId));
  const graph = workspace.runtime.graph;
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") throw new Error("project");
  const definitionId = project.definitionIds[0] as EntryId<"definition">;
  const definition = graph.getEntry(definitionId);
  if (definition?.kind !== "definition") throw new Error("definition");
  const rootId = definition.templateRootId as NodeId;
  workspace.showDefinition(definitionId);
  return {
    workspace,
    graph,
    rootId,
    definitionId,
    pageId: project.pageIds[0]!,
  };
}
type Opened = ReturnType<typeof openPresetLayout>;

/** The main slot's box of a preset applied to a new layout, by breakpoint (N4's reference). */
export function freshMainBoxes(host: PresetScenarioHost) {
  const cache = new Map<string, Record<BreakpointName, Box>>();
  return (presetKey: string) => {
    let boxes = cache.get(presetKey);
    if (!boxes) {
      const opened = openPresetLayout(host);
      const driver = scenarioDriver(opened);
      driver.apply(presetKey, "replace");
      boxes = Object.fromEntries(
        SCENARIO_BREAKPOINTS.map((breakpoint) => {
          opened.workspace.setBreakpoint(breakpoint);
          return [breakpoint, driver.box(driver.mainSlot()!)!];
        }),
      ) as Record<BreakpointName, Box>;
      cache.set(presetKey, boxes);
      host.engine.clear();
    }
    return boxes;
  };
}

function scenarioDriver({ workspace, graph, rootId }: Opened) {
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  const slots = (at: NodeId = rootId) => catalogLayoutSlots(graph, at);
  const mainSlot = () =>
    (
      slots().find((slot) => slot.slotName === "main") ??
      slots().find((slot) => slot.slotName === "section")
    )?.nodeId;
  const box = (id: NodeId): Box | undefined => {
    const record = workspace.recordsOfNode(id)[0];
    return record
      ? workspace.root.getGeometry([record]).get(record)
      : undefined;
  };
  const apply = (
    presetKey: string,
    mode: PresetMode,
    options: { into?: Record<string, string>; at?: NodeId } = {},
  ): boolean => {
    const command = catalogLayoutPresetCommand(graph, {
      rootId: options.at ?? rootId,
      presetKey,
      mode,
      into: options.into,
      newId: workspace.newId,
    });
    if (command) workspace.execute(command);
    return !!command;
  };
  const style = (id: NodeId, styles: Record<string, string | number>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        ...catalogStyleWritesOf(styles),
      } as Parameters<typeof setFields>[0]),
    );
  const layoutOf = (id: NodeId) =>
    catalogAuthoredValues(node(id).layout ?? {}) as Record<string, unknown>;
  /** Every entry of the document with its keys in order (history · idempotence compare it). */
  const snapshot = () => JSON.stringify(sorted(graph.exportDocument().entries));
  return { node, slots, mainSlot, box, apply, style, layoutOf, snapshot };
}

/** What the author made in a scenario — N1 reads it after every step. */
interface Ledger {
  /** Sized elements: they exist, hang in the layout (or a page) and show at every width. */
  elements: Map<NodeId, { height: number; loose: boolean }>;
  /** Events and variables. */
  entries: Set<string>;
  /** What a page put in a slot. */
  pageNodes: Set<NodeId>;
  /** Origin instances the author renamed. */
  renamed: Map<NodeId, string>;
  /** Inner arrangement: two children that stand side by side (or stacked) — as before the preset. */
  arranged: { slot: NodeId; first: NodeId; second: NodeId; row: boolean }[];
  /** Inner slots of a preset applied inside a slot. */
  innerSlots: Map<NodeId, string>;
  /** A slot's own paint. */
  painted: { slot: NodeId; slotName: string }[];
  /** A slot's own alignment, with nothing in it. */
  aligned: NodeId[];
  /** Body children in flow, in the order they were made. */
  loose: NodeId[];
  /** Which side of `main` each was put on — by the author, or by the last operation on it. */
  side: Map<NodeId, "before" | "after">;
}

export interface ScenarioViolation {
  invariant: string;
  step: string;
  detail: string;
}

/**
 * Runs one case of the table in `opened` and returns every invariant it broke (empty = the case holds).
 * `fresh`: N4's reference. `onLayout` (the browser run): called at every measured state and width
 * with the body's direct children, to compare the Canvas boxes with the DOM's (N5).
 */
export async function runPresetScenario(
  opened: Opened,
  scenario: PresetScenario,
  options: {
    fresh: (presetKey: string) => Record<BreakpointName, Box>;
    /** Every measured state as text (a single case run by hand). */
    trace?: (line: string) => void;
    onLayout?: (at: {
      breakpoint: BreakpointName;
      rootId: NodeId;
      children: readonly NodeId[];
      box: (id: NodeId) => Box | undefined;
      fail: (detail: string) => void;
    }) => void | Promise<void>;
  },
): Promise<ScenarioViolation[]> {
  const { workspace, graph, rootId, definitionId, pageId } = opened;
  const driver = scenarioDriver(opened);
  const { node, slots, mainSlot, box, apply, style, layoutOf, snapshot } =
    driver;
  const violations: ScenarioViolation[] = [];
  let step = "setup";
  /** What the author's own arrangement already breaks (`checkPlaces` `note`). */
  const known = new Set<string>();

  const fail = (invariant: string, detail: string) =>
    violations.push({ invariant, step, detail });
  const ledger: Ledger = {
    elements: new Map(),
    entries: new Set(),
    pageNodes: new Set(),
    renamed: new Map(),
    arranged: [],
    innerSlots: new Map(),
    painted: [],
    aligned: [],
    loose: [],
    side: new Map(),
  };

  let made = 0;
  const entryOf = (
    definitionId: string,
    id = `project:node:author-${made++}`,
  ) =>
    ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    }) as unknown as NodeEntry;
  const insert = (
    parent: NodeId,
    entry: NodeEntry,
    extra: Partial<Parameters<typeof insertNodes>[0]> = {},
  ) => {
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: parent },
        entries: [entry],
        rootIds: [entry.id],
        newId: workspace.newId,
        ...extra,
      }),
    );
    return entry.id;
  };
  /** A sized element of the author's. */
  const element = (
    parent: NodeId,
    size: { width?: string | number; height: number },
    index?: number,
  ) => {
    const id = insert(
      parent,
      entryOf(FRAME),
      index === undefined ? {} : { index },
    );
    style(id, {
      height: size.height,
      ...(size.width === undefined ? {} : { width: size.width }),
    });
    ledger.elements.set(id, { height: size.height, loose: false });
    return id;
  };
  /** A button in `main` whose press does `action` (owned by `ownerId`, or by the button). */
  const eventFrom = (action: object, ownerId?: NodeId) => {
    const button = entryOf(BUTTON);
    const id = `project:interaction:author-${made++}`;
    insert(mainSlot()!, button, {
      related: [
        {
          kind: "interaction",
          id,
          ownerId: ownerId ?? button.id,
          trigger: "onPress",
          actions: [action],
        },
      ] as unknown as Parameters<typeof insertNodes>[0]["related"],
    });
    ledger.entries.add(id);
    ledger.entries.add(button.id);
  };
  let page: ReturnType<typeof usePage> | undefined;
  const usePage = () => {
    const body = (graph.getEntry(pageId) as unknown as { children: NodeId[] })
      .children[0]!;
    workspace.execute(
      catalogPageCommands.layout(pageId, definitionId, workspace.newId),
    );
    const pageSlots = () => catalogPageLayoutSlots(graph, pageId)?.slots ?? [];
    return {
      put: (slotName: string) => {
        const at = pageSlots().find((item) => item.name === slotName);
        if (!at) return;
        const entry = entryOf(FRAME);
        workspace.execute(
          insertNodes({
            parent: {
              kind: "descendant",
              ownerId: body,
              address: { instances: [body], templatePath: [...at.path] },
            },
            entries: [entry],
            rootIds: [entry.id],
            newId: workspace.newId,
          }),
        );
        ledger.pageNodes.add(entry.id);
      },
      slotOf: (id: NodeId) => {
        const parent = catalogParentOfNode(graph, id);
        if (parent?.kind !== "descendant") return undefined;
        return pageSlots().find(
          (item) => item.path.join() === parent.address.templatePath.join(),
        )?.name;
      },
    };
  };

  const decorate = (
    slot: ReturnType<typeof slots>[number],
    content: SlotContent,
  ) => {
    const id = slot.nodeId;
    if (slot.definitionId !== FRAME) {
      // An origin instance (App header · side panel): the author can change it, or point at it.
      if (content === "asPreset") return;
      if (content === "paint") {
        style(id, { backgroundColor: PAINT });
        ledger.painted.push({ slot: id, slotName: slot.slotName });
        return;
      }
      if (content === "pointed" && slot.definitionId.includes("sidenavpanel")) {
        eventFrom({
          opcode: "capability",
          target: { nodeId: id },
          capabilityId: "toggleCollapse",
        });
        return;
      }
      workspace.execute(renameNode({ id, name: "Mine" }));
      ledger.renamed.set(id, "Mine");
      return;
    }
    switch (content) {
      case "asPreset":
        return;
      case "element":
        element(id, { width: 80, height: 40 });
        break;
      case "innerOnly":
        style(id, { justifyContent: "center" });
        ledger.aligned.push(id);
        return;
      case "innerElement": {
        // (A column where the preset has a row, a row elsewhere: the author's own either way.)
        const row = layoutOf(id).flexDirection !== "row";
        style(id, { display: "flex", flexDirection: row ? "row" : "column" });
        const [first, second] = [
          element(id, { width: 40, height: 30 }),
          element(id, { width: 40, height: 30 }),
        ];
        ledger.arranged.push({ slot: id, first, second, row });
        break;
      }
      case "alignedElements": {
        // An alignment only: it leans on the `display` · direction the preset wrote (a column card).
        const leans = layoutOf(id).display !== undefined;
        // (A value no preset writes: one a preset writes too — the old one, or the next — is read as
        // the preset's, and the slot takes the next preset's layout.)
        style(id, { alignItems: "flex-end" });
        const [first, second] = [
          element(id, { width: 40, height: 30 }),
          element(id, { width: 40, height: 30 }),
        ];
        // (Without a `display` of its own the next preset arranges the slot: nothing to keep.)
        if (leans)
          ledger.arranged.push({ slot: id, first, second, row: false });
        break;
      }
      case "paint":
        style(id, { backgroundColor: PAINT });
        ledger.painted.push({ slot: id, slotName: slot.slotName });
        return;
      case "variable": {
        const variable = `project:stateVariable:author-${made++}`;
        const project = graph.getEntry(graph.projectId) as unknown as {
          stateVariableIds?: string[];
        };
        workspace.execute(() => ({
          label: "variable",
          ops: [
            {
              kind: "put",
              entry: {
                kind: "stateVariable",
                id: variable,
                ownerId: id,
                name: `state${made}`,
                valueType: "boolean",
                defaultValue: false,
              } as never,
            },
            {
              kind: "put",
              entry: {
                ...project,
                stateVariableIds: [
                  ...(project.stateVariableIds ?? []),
                  variable,
                ],
              } as never,
            },
          ],
        }));
        ledger.entries.add(variable);
        break;
      }
      case "event":
        eventFrom({ opcode: "navigate", pageId }, id);
        break;
      case "pointed": {
        const part = insert(id, entryOf(SIDE_PANEL));
        ledger.entries.add(part);
        eventFrom({
          opcode: "capability",
          target: { nodeId: part },
          capabilityId: "toggleCollapse",
        });
        break;
      }
      case "pageFill":
        page ??= usePage();
        page.put(slot.slotName);
        return;
      case "innerPreset": {
        if (!apply("content-supporting", "replace", { at: id })) return;
        const inner = slots(id);
        element(inner[0]!.nodeId, { width: 80, height: 40 });
        for (const item of inner)
          ledger.innerSlots.set(item.nodeId, item.slotName);
        break;
      }
    }
  };

  const children = () => node(rootId).children;
  /** The index for `at` among the body's children (without `moved`, as a move counts them). */
  const indexAt = (at: LooseSpec["at"], moved?: NodeId) => {
    const main = children()
      .filter((id) => id !== moved)
      .indexOf(mainSlot()!);
    return at === "first"
      ? 0
      : at === "beforeMain"
        ? Math.max(main, 0)
        : at === "afterMain"
          ? main + 1
          : at === "end"
            ? children().filter((id) => id !== moved).length
            : undefined;
  };
  const addLoose = (spec: LooseSpec) => {
    const id = element(
      rootId,
      {
        height: spec.height,
        ...(spec.width === "auto"
          ? {}
          : { width: spec.width === "fixed" ? "200px" : "100%" }),
      },
      indexAt(spec.at),
    );
    ledger.elements.set(id, { height: spec.height, loose: true });
    if (spec.absolute) style(id, { position: "absolute" });
    ledger.loose.push(id);
    return id;
  };
  const isOver = (id: NodeId) =>
    ["absolute", "fixed"].includes(String(layoutOf(id).position));

  /** The columns as the author sized them (A8 `tracks` · `evenTracks`): no later operation in the body drops that. */
  let sized: string | undefined;
  /** The main slot the author gave a height (A8 `mainHeight`): no preset or operation drops it. */
  let heights: (NonNullable<(typeof MAIN_HEIGHTS)[AuthorChange]> & {
    main: NodeId;
  })[] = [];
  /** A8 — returns whether the frame is no longer a preset's. */
  const authorChange = (
    change: AuthorChange,
    preset: string,
    /** The frame is a preset's (not a merge's mix of two): a moved slot stays where it was moved. */
    placed = true,
  ): boolean => {
    const main = mainSlot();
    if (change === "none" || !main) return false;
    const columns = String(layoutOf(rootId).gridTemplateColumns ?? "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (change === "reordered") {
      workspace.execute(
        moveNodes({
          ids: [main],
          parent: { kind: "node", id: rootId },
          index: 0,
          newId: workspace.newId,
        }),
      );
      // (The step that moved it does not put it back among the preset's slots — a header kept across
      // the frame, like what is no slot, stands where its row is.)
      const own = new Set(
        LAYOUT_PRESETS[preset]!.slots.map(({ name }) => name),
      );
      const first = children().find((id) =>
        slots().some((slot) => slot.nodeId === id && own.has(slot.slotName)),
      );
      if (placed && first !== main)
        fail("N8", "작성자가 맨 앞으로 옮긴 main 이 같은 조작에서 되돌려졌다");
      return true;
    }
    const height = MAIN_HEIGHTS[change];
    if (height) {
      // (While something is under `main` its minimum is that already: nothing to tell the author's by.)
      if (
        height.key === "minHeight" &&
        JSON.stringify(node(main).visual).includes("100vh")
      )
        return false;
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: main }],
          ...(height.layer ? { breakpoint: height.layer } : {}),
          ...catalogStyleWritesOf({ [height.key]: height.value }),
        } as Parameters<typeof setFields>[0]),
      );
      heights = heights.filter(
        (item) =>
          item.main !== main ||
          item.key !== height.key ||
          item.layer !== height.layer,
      );
      heights.push({ ...height, main });
      ownMinimum ||= height.key === "minHeight";
      return false;
    }
    if (layoutOf(rootId).display !== "grid" || !columns.length) return false;
    if (change === "panelTracks") {
      // (As the Grid panel writes a Fill track.)
      const fill = (value: unknown) =>
        String(value).replace(/(?<!, )\b1fr/g, "minmax(0, 1fr)");
      const { gridTemplateColumns, gridTemplateRows } = layoutOf(rootId);
      style(rootId, {
        gridTemplateColumns: fill(gridTemplateColumns),
        ...(gridTemplateRows
          ? { gridTemplateRows: fill(gridTemplateRows) }
          : {}),
      });
      return true;
    }
    if (change === "tracks" || change === "evenTracks") {
      // (A length a preset never writes, or sizes it does write — in another column.)
      sized = (
        change === "tracks"
          ? ["300px", ...columns.slice(1)]
          : columns.map(() => "1fr")
      ).join(" ");
      style(rootId, { gridTemplateColumns: sized });
      // (Tracks of another size are still the preset's — but applying it again sizes them back.)
      return true;
    }
    style(rootId, {
      gridTemplateColumns: [
        ...columns.slice(0, -1),
        "minmax(0, 1fr)",
        "1fr",
      ].join(" "),
    });
    style(main, {
      gridColumnStart: `${columns.length + 1}`,
      gridColumnEnd: `${columns.length + 2}`,
    });
    return true;
  };

  // ---- the checks ------------------------------------------------------------------------------

  /** Slots a part of the new preset's took the place of. */
  const partsInstead = new Set<NodeId>();
  const inLayout = (id: string) => {
    for (let at: string | undefined = id, hops = 0; at && hops < 64; hops++) {
      const entry = graph.getEntry(at);
      if (!entry) return false;
      if (entry.kind === "definition" || entry.kind === "page") return true;
      at = graph.ownerOf(at);
    }
    return false;
  };
  /** N1 — nothing of the author's is gone. `slotsToo`: also what stood in the slots (not after a replace). */
  const checkKept = (slotsToo: boolean) => {
    for (const id of ledger.loose)
      if (!inLayout(id)) fail("N1", `본문 직속 요소 ${id} 가 없다`);
    for (const id of ledger.pageNodes) {
      if (!inLayout(id)) fail("N1", `페이지가 넣은 요소 ${id} 가 없다`);
      else if (!page?.slotOf(id))
        fail("N1", `페이지가 넣은 요소 ${id} 가 어느 Slot 에도 없다`);
    }
    if (!slotsToo) return;
    for (const id of ledger.elements.keys())
      if (!inLayout(id)) fail("N1", `요소 ${id} 가 없다`);
    for (const id of ledger.entries) {
      const entry = graph.getEntry(id);
      if (!entry) fail("N1", `이벤트 · 변수 · 부품 ${id} 가 없다`);
      else if (
        (entry.kind === "interaction" || entry.kind === "stateVariable") &&
        !graph.getEntry(entry.ownerId)
      )
        fail("N1", `${id} 의 주인 ${entry.ownerId} 가 없다`);
    }
    for (const [id, name] of ledger.renamed) {
      if (!inLayout(id)) fail("N1", `이름을 바꾼 부품 ${id} 가 없다`);
      else if (node(id).name !== name)
        fail("N1", `부품 ${id} 의 이름이 ${String(node(id).name)} 이 됐다`);
    }
    for (const [id, name] of ledger.innerSlots)
      if (!inLayout(id) || node(id).slot?.name !== name)
        fail("N1", `안쪽 프리셋의 Slot ${name} (${id}) 이 없다`);
    for (const { slot, slotName } of ledger.painted) {
      // (An empty slot's paint goes to the part that takes its place.)
      const now = graph.getEntry(slot)
        ? slot
        : slots().find((item) => item.slotName === slotName)?.nodeId;
      if (!now) fail("N1", `칠한 Slot ${slotName} 이 없다`);
      else if (
        !JSON.stringify(node(now).visual).toLowerCase().includes("ff0000")
      )
        fail("N1", `Slot ${slotName} 의 칠이 없다`);
    }
    for (const id of ledger.aligned) {
      // (An empty slot whose name the preset has as an origin's part gives way to that part.)
      const entry = graph.getEntry(id);
      if (!entry) {
        if (!partsInstead.has(id))
          fail("N1", `안쪽 배치를 정한 Slot ${id} 가 없다`);
      } else if (layoutOf(id).justifyContent !== "center")
        fail("N1", `Slot ${id} 의 안쪽 정렬이 없다`);
    }
    for (const { main, key, value, layer } of heights) {
      const held = (layer ? node(main).responsive?.[layer] : node(main)) ?? {};
      const now = {
        ...catalogAuthoredValues(held.visual ?? {}),
        ...catalogAuthoredValues(held.sizing ?? {}),
      } as Record<string, unknown>;
      if (
        Number.parseFloat(String(now[key])) !== Number.parseFloat(String(value))
      )
        fail(
          "N1",
          `작성자가 정한 main 의 ${key} ${value} 가 ${String(now[key])} 이 됐다`,
        );
    }
  };
  /** The author set a minimum of their own at some point: with it a height is not what `main` has to be. */
  let ownMinimum = false;
  /** Whether the author's height is the one `main` has at a width. */
  const setHeight = (breakpoint: BreakpointName) =>
    // (A minimum of the author's own goes first.)
    !ownMinimum && heights.some((item) => item.at?.includes(breakpoint));
  const overlap = (a: Box, b: Box) =>
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > EPSILON &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > EPSILON;
  const round = (value: Box) =>
    [value.x, value.y, value.width, value.height].map(Math.round).join(",");

  /**
   * N2 · N3 · N4 · N8 at the three widths. `preset`: the frame is a preset's — in the author's own
   * arrangement only what holds for any: nothing new covers another (N2), the Canvas is the Preview (N5).
   */
  const checkPlaces = async (at: {
    preset: string | undefined;
    sides: boolean;
    /** What was moved into a slot may be wider than it (see the table's open cells). */
    columns?: boolean;
    /** Only note what is broken now (the author's own arrangement, before an operation in it). */
    note?: boolean;
  }) => {
    for (const breakpoint of SCENARIO_BREAKPOINTS) {
      workspace.setBreakpoint(breakpoint);
      const where = (invariant: string, detail: string, what = detail) => {
        const key = `${invariant} ${breakpoint} ${what}`;
        if (at.note) known.add(key);
        else if (!known.has(key)) fail(invariant, `${breakpoint} · ${detail}`);
      };
      const width = CANVAS_VIEWPORT[breakpoint].width;
      const root = box(rootId);
      if (!root) {
        where("N3", "본문의 상자가 없다");
        continue;
      }
      if (!at.note)
        await options.onLayout?.({
          breakpoint,
          rootId,
          children: children(),
          box,
          fail: (detail) => where("N5", detail),
        });
      const names = new Map(
        slots().map((slot) => [slot.nodeId, slot.slotName]),
      );
      const flow = children()
        .filter((id) => !isOver(id))
        .map((id) => ({
          id,
          name: names.get(id) ?? `요소 ${ledger.loose.indexOf(id)}`,
          box: box(id),
          sticky: layoutOf(id).position === "sticky",
        }));
      options.trace?.(
        `${step} · ${breakpoint} · 본문 ${round(root)} · ${flow
          .map((item) => `${item.name} ${item.box ? round(item.box) : "-"}`)
          .join(" | ")}`,
      );
      const shown = flow.filter(
        (item): item is typeof item & { box: Box } =>
          !!item.box && item.box.width > EPSILON && item.box.height > EPSILON,
      );
      // N3 — on the page.
      if (Math.abs(root.width - width) > EPSILON)
        where("N3", `본문 폭 ${root.width} ≠ 화면 ${width}`);
      for (const item of at.preset && !at.columns ? shown : [])
        if (
          item.box.x < -EPSILON ||
          item.box.y < -EPSILON ||
          item.box.x + item.box.width > width + EPSILON ||
          item.box.y + item.box.height > root.height + EPSILON
        )
          where(
            "N3",
            `${item.name} (${round(item.box)}) 가 본문 (${round(root)}) 밖`,
            item.name,
          );
      for (const [id, { height, loose }] of ledger.elements) {
        // (One placed over the page has no size but its content's.)
        if (!graph.getEntry(id) || isOver(id) || !at.preset) continue;
        const own = box(id);
        if (!own || own.width <= EPSILON || own.height <= EPSILON)
          where(
            "N3",
            `요소 ${id} 가 보이지 않는다 (${own ? round(own) : "-"})`,
            id,
          );
        else if (
          loose &&
          children().includes(id) &&
          Math.abs(own.height - height) > EPSILON
        )
          where("N3", `본문 직속 요소의 높이 ${own.height} ≠ ${height}`);
      }
      // N2 — nothing covers another (an app frame's header covers the top of its side column).
      for (const [index, a] of shown.entries())
        for (const b of shown.slice(index + 1))
          if (!(a.sticky && b.sticky) && overlap(a.box, b.box))
            where(
              "N2",
              `${a.name} (${round(a.box)}) 과 ${b.name} (${round(b.box)}) 이 겹친다`,
              `${a.name} ${b.name}`,
            );
      // N4 — the content area does not fold.
      const main = mainSlot();
      const mainBox = main && box(main);
      if (main && children().includes(main) && at.preset) {
        if (
          !mainBox ||
          (!at.columns && mainBox.width < EMPTY_SLOT_MIN_HEIGHT - EPSILON) ||
          // (With content it is as high as that.)
          (!node(main).children.length &&
            mainBox.height < EMPTY_SLOT_MIN_HEIGHT - EPSILON)
        )
          where(
            "N4",
            `main 이 ${mainBox ? round(mainBox) : "-"} — 폭 · 빈 main 의 높이 하한 ${EMPTY_SLOT_MIN_HEIGHT}`,
            "main",
          );
        else if (at.preset && !at.sides) {
          const fresh = options.fresh(at.preset)[breakpoint];
          if (
            Math.abs(mainBox.x - fresh.x) > 1 ||
            Math.abs(mainBox.width - fresh.width) > 1
          )
            where(
              "N4",
              `main 의 x · 폭 ${Math.round(mainBox.x)},${Math.round(mainBox.width)} ≠ 새 프리셋 ${fresh.x},${fresh.width}`,
            );
        }
        // … and gives none of its height to what stands under it: an element, or an area that is a row
        // there on a tablet.
        const under = flow.some((item) =>
          names.has(item.id)
            ? breakpoint === "tablet" &&
              item.name !== "footer" &&
              !LAYOUT_PRESETS[at.preset!]!.slots.some(
                (slot) => slot.name === item.name,
              ) &&
              !!mainBox &&
              !!item.box &&
              item.box.y >= mainBox.y + mainBox.height - EPSILON
            : children().indexOf(item.id) > children().indexOf(main),
        );
        if (
          mainBox &&
          under &&
          !heights.some((item) => item.at?.includes(breakpoint)) &&
          !MAIN_IS_A_CARD.includes(at.preset)
        ) {
          const { height } = options.fresh(at.preset)[breakpoint];
          if (mainBox.height < height - 1)
            where(
              "N4",
              `main 의 높이 ${Math.round(mainBox.height)} < 새 프리셋 ${Math.round(height)}`,
              "main height",
            );
        }
      }
      // N1 — the height the author gave it is the one it has.
      if (
        setHeight(breakpoint) &&
        mainBox &&
        at.preset &&
        Math.abs(mainBox.height - AUTHOR_HEIGHT) > EPSILON
      )
        where("N1", `main 의 높이 ${mainBox.height} ≠ 정한 ${AUTHOR_HEIGHT}`);
      // N8 — what was put before `main` is above it, what was put after it below …
      if (at.preset && mainBox)
        for (const item of shown) {
          const side = ledger.side.get(item.id);
          if (
            side === "before"
              ? item.box.y + item.box.height > mainBox.y + EPSILON
              : side === "after" &&
                item.box.y < mainBox.y + mainBox.height - EPSILON
          )
            where(
              "N8",
              `main ${side === "before" ? "앞" : "뒤"} 에 둔 ${item.name} (${round(item.box)}) 이 main (${round(mainBox)}) 의 ${side === "before" ? "위" : "아래"} 가 아니다`,
              `side ${item.name}`,
            );
        }
      // … and top to bottom as the body's children stand: what is no slot against `main`, a header,
      // a footer and each other.
      if (at.preset && mainBox) {
        const bands = shown.filter(
          (item) =>
            item.id === main ||
            !names.has(item.id) ||
            ["header", "footer"].includes(names.get(item.id)!),
        );
        for (const [index, a] of bands.entries())
          for (const b of bands.slice(index + 1)) {
            if (names.has(a.id) && names.has(b.id)) continue;
            const apart = a.id === main || b.id === main;
            if (
              apart
                ? a.box.y + a.box.height > b.box.y + EPSILON
                : a.box.y > b.box.y + EPSILON
            )
              where(
                "N8",
                `${a.name} (${round(a.box)}) 이 ${b.name} (${round(b.box)}) 보다 앞인데 아래에 있다`,
              );
          }
      }
      // N1 — the inner arrangement as it was (read at the widest width: narrower ones may stack).
      if (breakpoint === "desktop")
        for (const { slot, first, second, row } of ledger.arranged) {
          const [a, b] = [box(first), box(second)];
          if (!graph.getEntry(slot) || !a || !b) continue;
          const isRow = b.x >= a.x + a.width - EPSILON;
          if (isRow !== row)
            where(
              "N1",
              `Slot ${slot} 의 안쪽 배치가 ${row ? "가로" : "세로"} 에서 바뀌었다 (${round(a)} · ${round(b)})`,
            );
        }
    }
    workspace.setBreakpoint("desktop");
  };

  /** N6 — one step, and Undo · Redo give the documents before and after. */
  const oneStep = (act: () => void) => {
    const history = () => workspace.history.getSnapshot().applied;
    const [steps, before] = [history(), snapshot()];
    act();
    const after = snapshot();
    if (after === before) return;
    if (history() !== steps + 1)
      fail("N6", `한 번의 조작이 ${history() - steps} 단계로 기록됐다`);
    const count = history() - steps;
    for (let at = 0; at < count; at++) workspace.undo();
    if (snapshot() !== before) fail("N6", "실행 취소 뒤 문서가 처음과 다르다");
    for (let at = 0; at < count; at++) workspace.redo();
    if (snapshot() !== after) fail("N6", "다시 실행 뒤 문서가 다르다");
  };
  /** What differs between two documents, by entry and field (the first few). */
  const difference = (before: string, after: string): string => {
    const [old, now] = [before, after].map(
      (text) => JSON.parse(text) as Record<string, unknown>,
    );
    const names = new Map(slots().map((slot) => [slot.nodeId, slot.slotName]));
    const label = (id: string) =>
      id === rootId
        ? "본문"
        : (names.get(id as NodeId) ??
          (ledger.loose.includes(id as NodeId)
            ? `요소 ${ledger.loose.indexOf(id as NodeId)}`
            : id.split(":").slice(0, 2).join(":")));
    const out: string[] = [];
    const walk = (path: string, a: unknown, b: unknown) => {
      if (JSON.stringify(a) === JSON.stringify(b)) return;
      const both = [a, b].every(
        (value) => value && typeof value === "object" && !Array.isArray(value),
      );
      if (!both) {
        const text = (value: unknown) =>
          path.endsWith(".children") && Array.isArray(value)
            ? value.map((id) => label(String(id))).join(",")
            : JSON.stringify(value);
        out.push(`${path}: ${text(a)} → ${text(b)}`);
        return;
      }
      const [left, right] = [a, b] as Record<string, unknown>[];
      for (const key of new Set([
        ...Object.keys(left!),
        ...Object.keys(right!),
      ]))
        walk(`${path}.${key}`, left![key], right![key]);
    };
    for (const id of new Set([...Object.keys(old!), ...Object.keys(now!)]))
      walk(label(id), old![id], now![id]);
    return out.slice(0, 6).join(" ; ").slice(0, 700);
  };
  /** N7 — the same preset again changes nothing. */
  const sameAgain = (presetKey: string) => {
    const before = snapshot();
    const steps = workspace.history.getSnapshot().applied;
    apply(presetKey, "rearrange");
    const after = snapshot();
    if (after !== before)
      fail(
        "N7",
        `${presetKey} 를 다시 적용하니 달라졌다 — ${difference(before, after)}`,
      );
    for (
      let count = workspace.history.getSnapshot().applied - steps;
      count > 0;
      count--
    )
      workspace.undo();
  };

  // ---- the case --------------------------------------------------------------------------------

  apply(scenario.from, "replace");
  const fromSlots = slots();
  const contentAt = (index: number) =>
    scenario.slots[index % scenario.slots.length]!;
  fromSlots.forEach((slot, index) => decorate(slot, contentAt(index)));
  scenario.loose.forEach(addLoose);
  authorChange(scenario.authorBefore, scenario.from);
  sized = undefined;
  // (A side column with something of the author's is as wide as that, not as the preset's part — and
  // an app frame's side panel folds by its own header.)
  const sides = fromSlots.some(
    (slot, index) =>
      slot.slotName !== "main" && contentAt(index) !== "asPreset",
  );
  // (Where each stands when the preset is applied: the author may have moved `main` since.)
  const sideOf = (at: LooseSpec["at"]) =>
    at === "first" || at === "beforeMain" ? "before" : "after";
  for (const id of ledger.loose)
    ledger.side.set(
      id,
      children().indexOf(id) < children().indexOf(mainSlot()!)
        ? "before"
        : "after",
    );
  // (The arrangement before, to compare the one after with.)
  workspace.setBreakpoint("desktop");
  for (const item of ledger.arranged) {
    const [a, b] = [box(item.first), box(item.second)];
    if (a && b) item.row = b.x >= a.x + a.width - EPSILON;
  }

  step = `${scenario.from} → ${scenario.to} (${scenario.mode})`;
  const asks =
    scenario.mode === "rearrange"
      ? catalogPresetLeftovers(graph, { rootId, presetKey: scenario.to })
      : [];
  const into: Record<string, string> = {};
  asks.forEach((ask, index) => {
    const pick = scenario.leftover[index % scenario.leftover.length]!;
    const target = ask.targets[(pick - 1) % Math.max(ask.targets.length, 1)];
    if (pick && target) into[ask.nodeId] = target;
  });
  const toSlots = LAYOUT_PRESETS[scenario.to]!.slots;
  if (scenario.mode === "rearrange")
    for (const slot of fromSlots) {
      const kind = contentAt(fromSlots.indexOf(slot));
      if (slot.definitionId !== FRAME) continue;
      if (
        toSlots.some((item) => item.name === slot.slotName && item.instanceOf)
      )
        partsInstead.add(slot.nodeId);
      // (Only styled: it stays, and nothing is asked.)
      if (
        (kind === "paint" || kind === "innerOnly") &&
        // (A preset's part in it that something else points at is asked about.)
        !slot.childCount &&
        asks.some((ask) => ask.nodeId === slot.nodeId)
      )
        fail("N1", `꾸미기만 한 빈 Slot ${slot.slotName} 을 묻는다`);
    }
  /** The author's 100vh while something is under `main` is also what is written there: no telling any more. */
  const dropSharedMinimum = () => {
    if (
      // (With a height of the author's nothing is written: the minimum is theirs.)
      !heights.some(
        (item) => item.key === "height" && item.at && !item.layer,
      ) &&
      ledger.loose.some(
        (id) =>
          !isOver(id) &&
          children().indexOf(id) > children().indexOf(mainSlot()!),
      )
    )
      heights = heights.filter((item) => item.key !== "minHeight");
  };
  let applied = false;
  oneStep(() => {
    applied = apply(scenario.to, scenario.mode, { into });
  });
  const placed = scenario.mode !== "merge";
  checkKept(scenario.mode !== "replace");
  // (A replace removes the slots with what the layout has in them: only the rest is read on.)
  if (scenario.mode === "replace") {
    for (const [id, { loose }] of ledger.elements)
      if (!loose) ledger.elements.delete(id);
    ledger.arranged.length = 0;
    ledger.painted.length = 0;
    ledger.aligned.length = 0;
    heights = [];
  }
  /** A slot was left over (kept as an area, or its content moved): `main` is not as in a new preset. */
  const extra = slots().filter(
    (slot) => !toSlots.some((item) => item.name === slot.slotName),
  );
  const leftover = asks.length > 0 || extra.length > 0;
  // N1 의 반대쪽 — a slot nobody touched goes with its preset.
  if (scenario.mode === "rearrange")
    for (const slot of extra)
      if (
        !asks.some((ask) => ask.nodeId === slot.nodeId) &&
        !ledger.painted.some((item) => item.slot === slot.nodeId) &&
        !ledger.aligned.includes(slot.nodeId)
      )
        fail("N1", `손대지 않은 빈 Slot ${slot.slotName} 이 남았다`);
  // (An origin part — an App header, as wide as its own content — moved into a side slot may not fit
  // there, nor several leftovers side by side in a `main` the author made a row.)
  const movedAsks = asks.filter((ask) => into[ask.nodeId]);
  const intoMain = [
    ...movedAsks.filter((ask) => into[ask.nodeId] === "main"),
    ...scenario.after.filter(
      (op) => op.kind === "move" && op.to === "intoMain",
    ),
  ];
  const columns =
    intoMain.length > 1 ||
    movedAsks.some(
      (ask) =>
        into[ask.nodeId] !== "main" &&
        fromSlots.find((slot) => slot.nodeId === ask.nodeId)?.definitionId !==
          FRAME,
    );
  if (placed && applied) {
    await checkPlaces({
      preset: scenario.to,
      sides: sides || leftover,
      columns,
    });
    step += " · 다시 적용";
    if (scenario.mode === "replace") apply(scenario.to, "rearrange");
    sameAgain(scenario.to);
  }

  dropSharedMinimum();
  const own = authorChange(scenario.authorAfter, scenario.to, placed);
  dropSharedMinimum();
  if (own && placed)
    await checkPlaces({ preset: undefined, sides: true, note: true });
  for (const [index, op] of scenario.after.entries()) {
    if (!placed) break;
    step = `조작 ${index + 1} (${op.kind})`;
    const pick = (which: number) =>
      ledger.loose.length
        ? ledger.loose[which % ledger.loose.length]
        : undefined;
    const target = op.kind === "add" ? undefined : pick(op.which);
    if (op.kind !== "add" && !target) continue;
    const styles = () =>
      JSON.stringify(
        [rootId, ...children()]
          .filter((id) => id !== addedId)
          .map((id) =>
            [
              node(id).layout,
              node(id).responsive?.tablet?.layout,
              node(id).responsive?.mobile?.layout,
            ].map((layout) => sorted(layout) ?? null),
          ),
      );
    let addedId: NodeId | undefined;
    const stood = styles();
    oneStep(() => {
      if (op.kind === "add") {
        addedId = addLooseStep(op.loose);
        ledger.side.set(addedId, sideOf(op.loose.at));
      } else if (op.kind === "delete") {
        workspace.execute(
          removeTargets({ targets: [{ kind: "node", id: target! }] }),
        );
        ledger.loose = ledger.loose.filter((id) => id !== target);
        ledger.elements.delete(target!);
      } else if (op.kind === "over") style(target!, { position: "absolute" });
      else if (op.to === "intoMain") {
        workspace.execute(
          moveNodes({
            ids: [target!],
            parent: { kind: "node", id: mainSlot()! },
            newId: workspace.newId,
          }),
        );
        ledger.loose = ledger.loose.filter((id) => id !== target);
        // (As wide as the slot's own layout makes an empty box: no size to read any more.)
        ledger.elements.delete(target!);
        ledger.entries.add(target!);
      } else {
        workspace.execute(
          moveNodes({
            ids: [target!],
            parent: { kind: "node", id: rootId },
            ...(indexAt(op.to, target) === undefined
              ? {}
              : { index: indexAt(op.to, target) }),
            newId: workspace.newId,
          }),
        );
        ledger.side.set(target!, sideOf(op.to));
      }
    });
    if (addedId && op.kind === "add" && !op.loose.absolute) {
      const footer = slots().find((slot) => slot.slotName === "footer");
      const [at, end] = [addedId, footer?.nodeId].map((id) =>
        children().indexOf(id!),
      );
      if (op.loose.at === "append" && end! >= 0 && at! > end!)
        fail("N8", "자리를 지정하지 않고 넣은 요소가 바닥글 뒤에 있다");
      if (own && scenario.authorAfter === "panelTracks") {
        for (const breakpoint of SCENARIO_BREAKPOINTS) {
          workspace.setBreakpoint(breakpoint);
          const [added, main] = [box(addedId)!, box(mainSlot()!)!];
          const least = options.fresh(scenario.to)[breakpoint].height;
          if (added.x + added.width > box(rootId)!.width + EPSILON)
            fail(
              "N3",
              `${breakpoint} · 패널이 쓴 열에 넣은 요소 (${round(added)}) 가 본문 밖`,
            );
          if (
            sideOf(op.loose.at) === "after" &&
            !heights.length &&
            !MAIN_IS_A_CARD.includes(scenario.to) &&
            main.height < least - 1
          )
            fail(
              "N4",
              `${breakpoint} · 패널이 쓴 행에서 main 의 높이 ${main.height} < ${least}`,
            );
        }
        workspace.setBreakpoint("desktop");
      }
      if (own && scenario.authorAfter === "mainMoved") {
        if (styles() !== stood)
          fail("N1", "직접 짠 배치에 넣으니 있던 것의 자리가 바뀌었다");
        for (const breakpoint of SCENARIO_BREAKPOINTS) {
          workspace.setBreakpoint(breakpoint);
          const [added, root] = [box(addedId)!, box(rootId)!];
          const width = op.loose.width === "fixed" ? 200 : root.width;
          if (
            Math.abs(added.x) > EPSILON ||
            added.width < width - EPSILON ||
            Math.abs(added.height - op.loose.height) > EPSILON
          )
            fail(
              "N3",
              `${breakpoint} · 직접 짠 배치에 넣은 요소 (${round(added)}) 가 전체 폭의 새 줄이 아니다`,
            );
        }
        workspace.setBreakpoint("desktop");
      }
    }
    checkKept(scenario.mode !== "replace");
    await checkPlaces({
      preset: own ? undefined : scenario.to,
      sides: sides || leftover,
      columns,
    });
    if (
      sized &&
      !String(layoutOf(rootId).gridTemplateColumns ?? "").startsWith(sized)
    )
      fail(
        "N1",
        `작성자가 고친 열 크기가 없어졌다 (${String(layoutOf(rootId).gridTemplateColumns)})`,
      );
    if (!own) sameAgain(scenario.to);
    dropSharedMinimum();
  }
  return violations;

  /** (One step: the element and its size.) */
  function addLooseStep(spec: LooseSpec) {
    const entry = entryOf(FRAME);
    const sized = catalogStyleWritesOf({
      height: spec.height,
      ...(spec.width === "auto"
        ? {}
        : { width: spec.width === "fixed" ? "200px" : "100%" }),
      ...(spec.absolute ? { position: "absolute" } : {}),
    }) as Partial<NodeEntry>;
    const set = (writes: object | undefined) =>
      Object.fromEntries(
        Object.entries(writes ?? {}).filter(
          ([, write]) => (write as { kind?: string }).kind === "set",
        ),
      );
    insert(
      rootId,
      {
        ...entry,
        visual: set(sized.visual),
        sizing: set(sized.sizing),
        ...(Object.keys(set(sized.layout)).length
          ? { layout: set(sized.layout) }
          : {}),
      } as NodeEntry,
      indexAt(spec.at) === undefined ? {} : { index: indexAt(spec.at) },
    );
    ledger.elements.set(entry.id, { height: spec.height, loose: true });
    ledger.loose.push(entry.id);
    return entry.id;
  }
}

/** A violation list as one message (the first few — a failing case usually repeats one cause). */
export function violationText(
  violations: readonly ScenarioViolation[],
): string {
  return violations
    .slice(0, 12)
    .map((item) => `[${item.invariant}] ${item.step} — ${item.detail}`)
    .join("\n");
}

/** A broken case as text: the case (paste it into `PRESET_TABLE_CASE`) and what it broke. */
export function failureText(
  scenario: PresetScenario,
  violations: readonly ScenarioViolation[],
): string {
  return `${JSON.stringify(scenario)}\n${violationText(violations)}`;
}
