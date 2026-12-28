import { catalogDropRestoredWrites } from "../../../catalogRuntime/restoredWrites";
import {
  clearTextRunMarks,
  isRichText,
  isTextRunMarkKey,
  richTextPlain,
} from "../../../../../../../packages/shared/src/catalog/document/textRuns";
import {
  catalogTokenValue,
  readThemeTokenValue,
} from "../../../../../../../packages/shared/src/catalog/document/themedToken";
import { catalogReadPositionConstraint } from "../../../catalogRuntime/positionConstraint";
import {
  catalogGlyphBoxClearCommand,
  catalogIsGlyphRecord,
} from "../../../catalogRuntime/glyphSize";
import { catalogIsOutOfFlow } from "../../../../../../../packages/shared/src/catalog/runtime/positioning";
import { resolveStylePanelCatalogPaint } from "../utils/specPresetResolver";
import {
  catalogDrawnBoxDelta,
  catalogDrawnFieldBoxVisual,
  catalogFieldBoxRole,
} from "../../../catalogRuntime/drawnBoxModel";
import {
  catalogHasDisplayedLayout,
  catalogParticipatesInFlow,
} from "../../../../../../../packages/shared/src/catalog/runtime/layoutParticipation";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  removeTargets,
  setFields,
  setWholeField,
} from "../../../../../../../packages/shared/src/catalog/commands";
import {
  stageOver,
  type CatalogCommand,
} from "../../../../../../../packages/shared/src/catalog/commands/compose";
import type {
  DefinitionId,
  EditTarget,
  EntryId,
  LayoutField,
  NodeId,
  WriteValue,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { catalogColumnSizeFits } from "../../../../../../../packages/shared/src/catalog/document/valueType";
import {
  catalogColorWheelDiameter,
  catalogColorWheelSizeOfBox,
} from "../../../../../../../packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox";
import type { FillItem } from "../../../../types/builder/fill.types";
import {
  panelFillItems,
  panelTokenUse,
  panelFillLayers,
  panelResolvedFillLayers,
} from "../../../catalogRuntime/panelTokens";
import {} from "../../../catalogRuntime/authoredStyle";
import { catalogBoxModel } from "../../../catalogRuntime/boxModel";
import { catalogPageDropCommand } from "../../../catalogRuntime/canvasPage";
import type { CatalogRecordPreview } from "../../../catalogRuntime/compositionRoot";
import { catalogDocumentColorSources } from "../../../catalogRuntime/documentColors";
import {
  catalogEditContract,
  catalogSemanticPatchCommand,
} from "../../../catalogRuntime/editContract";
import { catalogEffectiveStyle } from "../../../catalogRuntime/effectiveStyle";
import {
  gridItemsInRemovedTracks,
  gridLinesAfterTrackMove,
  gridLinesAfterTrackRemoval,
} from "../../../catalogRuntime/gridTrackEdit";
import {
  gridTrackList,
  gridTrackListTemplate,
  gridTrackWithLimit,
} from "../utils/gridTracks";
import {
  gridLayout,
  gridPlacement,
  lengthPx,
} from "../../../catalogRuntime/canvasGridCells";
import {
  catalogAbsoluteCommand,
  catalogPositionChangeCommand,
} from "../../../catalogRuntime/position";
import {
  useCatalogEditContract,
  useCatalogSession,
} from "../../../catalogRuntime/react";
import {
  catalogFieldsAt,
  catalogOverrideSeed,
  catalogResponsiveSummary,
  catalogVisibilityEdit,
  type CatalogDisplayLayers,
} from "../../../catalogRuntime/responsiveFields";
import { targetKey } from "../../../catalogRuntime/session";
import {
  catalogFillAt,
  catalogRatioCommand,
  catalogSizingCommand,
} from "../../../catalogRuntime/sizing";
import {
  catalogDirtyStyleProps,
  catalogResetStyleWrites,
} from "../../../catalogRuntime/styleDirty";
import {
  catalogAuthoredValues,
  catalogStylePreviewPatch,
  CatalogStyleValueError,
  catalogStyleView,
  catalogStyleWritesOf,
} from "../../../catalogRuntime/styleFields";
import { catalogSubpartOwnerType } from "../../../catalogRuntime/subpart";
import { catalogElementlessType } from "../../../../../../../packages/shared/src/catalog/runtime/elementless";
import {
  catalogResizableLength,
  catalogResizablePanelAxis,
  catalogResizablePreviewGrow,
  RESIZABLE_PANEL_TYPE,
} from "../../../../../../../packages/shared/src/catalog/runtime/resizablePanels";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import type { SelectedElement } from "../../../inspector/types";
import { runBuiltCatalogCommand } from "../../../catalogRuntime/commandRunner";
import {
  resolveEligibleSeedDefault,
  SHORTHAND_TO_LONGHAND,
} from "../../../stores/utils/responsiveWriteRouting";
import type { ElementStyleContext } from "../hooks/useElementStyleContext";
import {
  useCatalogLayoutValue,
  useCatalogLayoutVersion,
} from "../hooks/useLayoutValue";
import type {
  StylesGridTrackEdit,
  StylesHost,
  StylesTargetSnapshot,
} from "../stylesHostContext";
import { FILL_DERIVED_STYLE_PROPS } from "../utils/fillDerivedStyleProps";
import { resolveElementFills } from "../utils/fillMigration";
import { isOwnerOrientationTag } from "../utils/orientationDrivenTags";
import { replayFillEdit } from "./fillEdit";
import { catalogDerivedRestVisual } from "../../../catalogRuntime/libraryVisual";

const noSubscription = () => () => {};

/** A record's own authored fields, following edits (the record's document target). */
function useOwnFieldsOf(workspace: CatalogWorkspace, id: string | null) {
  const target = useMemo(
    () => (id ? workspace.itemOfRecord(id)?.target : undefined),
    [workspace, id],
  );
  const subscribe = useCallback(
    (notify: () => void) =>
      target
        ? workspace.readModel.subscribeOwnFields(target, notify)
        : noSubscription(),
    [workspace, target],
  );
  const own = useSyncExternalStore(subscribe, () =>
    target ? workspace.readModel.ownFields(target) : undefined,
  );
  return { target, own };
}

/** A node's own `children` write as its value (`{ kind: "set", value }` → value). */
function ownChildrenValue(own: { props?: Record<string, unknown> }): unknown {
  const write = own.props?.children as
    { kind?: string; value?: unknown } | undefined;
  return write?.kind === "set" ? write.value : undefined;
}

/** ADR-299 — the range-key axes a text's written runs carry (empty for a plain text). */
function textRunAxesOf(children: unknown): string[] {
  if (!isRichText(children)) return [];
  const axes = new Set<string>();
  for (const run of children.runs)
    for (const key of Object.keys(run.marks ?? {})) axes.add(key);
  return [...axes];
}

/**
 * The node a target's values come from before its own (the old Styles host's `origin`): a project
 * component instance's template root, an instance position's project template node. A built-in
 * library origin has none here (its values are the catalog's).
 */
function masterTargetOf(
  workspace: CatalogWorkspace,
  target: EditTarget | undefined,
): EditTarget | undefined {
  if (!target) return undefined;
  const graph = workspace.runtime.graph;
  if (target.kind === "descendant") {
    const last = target.address.templatePath.at(-1);
    return last?.startsWith("project:node:")
      ? { kind: "node", id: last as NodeId }
      : undefined;
  }
  const node = graph.getEntry(target.id);
  if (node?.kind !== "node" || !node.definitionId.startsWith("project:"))
    return undefined;
  const definition = graph.getEntry(node.definitionId);
  return definition?.kind === "definition"
    ? { kind: "node", id: definition.templateRootId as NodeId }
    : undefined;
}

function useMasterFieldsOf(
  workspace: CatalogWorkspace,
  target: EditTarget | undefined,
) {
  const master = useMemo(
    () => masterTargetOf(workspace, target),
    [workspace, target],
  );
  const subscribe = useCallback(
    (notify: () => void) =>
      master
        ? workspace.readModel.subscribeOwnFields(master, notify)
        : noSubscription(),
    [workspace, master],
  );
  return useSyncExternalStore(subscribe, () =>
    master ? workspace.readModel.ownFields(master) : undefined,
  );
}

/**
 * The `display` the target's component gives it at each width: its Library template node's, or
 * the project component's node it comes from.
 */
function inheritedDisplayOf(
  workspace: CatalogWorkspace,
  target: EditTarget,
): CatalogDisplayLayers {
  const graph = workspace.runtime.graph;
  const master = masterTargetOf(workspace, target);
  if (master) {
    const own = workspace.readModel.ownFields(master);
    return {
      desktop: catalogFieldsAt(own, "desktop").layout.display,
      tablet: catalogFieldsAt(own, "tablet").layout.display,
      mobile: catalogFieldsAt(own, "mobile").layout.display,
    };
  }
  let templateId: string | undefined;
  if (target.kind === "descendant")
    templateId = target.address.templatePath.at(-1);
  else {
    const node = graph.getEntry(target.id);
    if (node?.kind === "node")
      templateId = graph.library.definitions.get(
        node.definitionId as never,
      )?.templateRootId;
  }
  const template = templateId
    ? graph.library.templates.get(templateId as never)
    : undefined;
  return {
    desktop: template?.layout?.display,
    tablet: template?.responsive?.tablet?.layout?.display,
    mobile: template?.responsive?.mobile?.layout?.display,
  };
}

/** The drawn parent record of a record (`null` at a page body or the page grid). */
function parentRecordOf(workspace: CatalogWorkspace, id: string | null) {
  const parentId = id ? workspace.root.domInputs.get(id)?.parentId : undefined;
  return parentId ? workspace.root.domInputs.get(parentId) : undefined;
}

/**
 * ADR-251 — an items wrapper's (RadioItems · CheckboxItems) Direction is its owner group's
 * `orientation`: the owner's target, else undefined (not a wrapper).
 */
function orientationOwnerTargetOf(
  workspace: CatalogWorkspace,
  id: string | null,
): EditTarget | undefined {
  const record = id ? workspace.root.domInputs.get(id) : undefined;
  if (!record) return undefined;
  const type =
    record.ruleId ??
    workspace.runtime.graph.getDefinition(record.definitionId as DefinitionId)
      ?.name;
  if (!isOwnerOrientationTag(type)) return undefined;
  const parent = parentRecordOf(workspace, id);
  return parent ? workspace.positionOfRecord(parent.id)?.target : undefined;
}

/** ADR-257: a Column's Styles keys that are its S2 width props. */
const COLUMN_STYLE_PROPS: ReadonlySet<string> = new Set([
  "width",
  "minWidth",
  "maxWidth",
]);

/**
 * A Styles length as a Column width: "" · "auto" → none (undefined), "120" · "120px" → 120,
 * "25%" · "2fr" (not for min / max — `staticOnly`) as they are; anything else → null (refused).
 */
export function catalogColumnStyleValue(
  text: string,
  staticOnly: boolean,
): number | string | undefined | null {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "auto") return undefined;
  const px = /^(\d+(?:\.\d+)?)(?:px)?$/.exec(trimmed);
  const value = px ? Number(px[1]) : trimmed;
  return catalogColumnSizeFits(value, staticOnly) ? value : null;
}

/**
 * ADR-258 후속: a ColorWheel's box is its S2 `size` (S2 sets the wheel's width/height from it over
 * any style) — its Styles width / height edit that prop. "" · "auto" → none (the default
 * diameter), "240" · "240px" → 240; anything else (%, fit-content …) → null (refused).
 */
export function catalogColorWheelStyleValue(
  text: string,
): number | undefined | null {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "auto") return undefined;
  const px = /^(\d+(?:\.\d+)?)(?:px)?$/.exec(trimmed);
  return px
    ? (catalogColorWheelSizeOfBox(Number(px[1]), undefined) ?? null)
    : null;
}

/**
 * ADR-318 후속 (사용자 2026-11-26 「Layout 탭 size 와 동기화」): a Resizable Panel's size along its
 * Group's axis is its share props, one store — the Styles Width (a vertical Group: Height) is
 * `defaultSize` (%), its Min · Max are `minSize` · `maxSize` (% or px). The other axis is the
 * Group's (the Panel stretches): the panel turns its fields off.
 */
type CatalogDomRecord = NonNullable<
  ReturnType<CatalogWorkspace["root"]["domInputs"]["get"]>
>;

/** A Resizable Panel record's Styles size axis (its Group's); undefined for any other record. */
function resizablePanelSizeAxis(
  workspace: CatalogWorkspace,
  record: CatalogDomRecord | undefined,
): "width" | "height" | undefined {
  if (!record || workspace.root.typeOf(record) !== RESIZABLE_PANEL_TYPE)
    return undefined;
  return catalogResizablePanelAxis(record.derivedProps) === "column"
    ? "height"
    : "width";
}

type ResizablePanelSizeProp = "defaultSize" | "minSize" | "maxSize";

/** A Panel's Styles size keys on each axis → its share props. */
const RESIZABLE_PANEL_STYLE_PROPS: Readonly<
  Record<"width" | "height", Readonly<Record<string, ResizablePanelSizeProp>>>
> = {
  width: { width: "defaultSize", minWidth: "minSize", maxWidth: "maxSize" },
  height: {
    height: "defaultSize",
    minHeight: "minSize",
    maxHeight: "maxSize",
  },
};

/**
 * A Styles length as a Panel size prop: "" · "auto" → none; `defaultSize` is a % number ("30" ·
 * "30%" → 30, at most 100), `minSize` · `maxSize` a "N%" · "Npx" text (a bare number is a % —
 * 사용자 결정 2). Anything else → null (refused).
 */
export function catalogResizablePanelStyleValue(
  prop: ResizablePanelSizeProp,
  text: string,
): number | string | undefined | null {
  const trimmed = text.trim();
  if (trimmed === "" || trimmed === "auto") return undefined;
  const length = catalogResizableLength(trimmed);
  if (!length) return null;
  if (prop !== "defaultSize") return length;
  return length.endsWith("%") ? Math.min(100, Number.parseFloat(length)) : null;
}

/**
 * What a Panel's size fields show: authored = its share props as lengths (no box style on its
 * axis — an absent prop is an absent value), effective = its drawn share (`_panelShare` — an
 * absent `defaultSize` shows the equal part it gets). Undefined for any other record.
 */
function resizablePanelView(
  workspace: CatalogWorkspace,
  record: CatalogDomRecord | undefined,
  props: Readonly<Record<string, unknown>>,
):
  | {
      axis: "width" | "height";
      style: Record<string, string | undefined>;
      effective?: string;
    }
  | undefined {
  const axis = resizablePanelSizeAxis(workspace, record);
  if (!axis) return undefined;
  const share = record!.derivedProps?._panelShare;
  return {
    axis,
    style: Object.fromEntries(
      Object.entries(RESIZABLE_PANEL_STYLE_PROPS[axis]).map(([key, prop]) => [
        key,
        catalogResizableLength(props[prop]),
      ]),
    ),
    ...(typeof share === "number"
      ? { effective: `${Math.round(share * 10) / 10}%` }
      : {}),
  };
}

/**
 * Splits Styles fields into the prop writes of the keys `propOf` names (`parse` reads a value —
 * null refuses it) and the rest (the Column · Resizable Panel · ColorWheel keys that are props).
 */
function splitPropStyles(
  fields: Record<string, string>,
  propOf: (key: string) => string | undefined,
  parse: (key: string, prop: string, text: string) => unknown,
): { patch: Record<string, unknown>; others: Record<string, string> } {
  const patch: Record<string, unknown> = {};
  const others: Record<string, string> = {};
  for (const [key, text] of Object.entries(fields)) {
    const prop = propOf(key);
    if (!prop) {
      others[key] = text;
      continue;
    }
    const value = parse(key, prop, text);
    if (value === null) throw new CatalogStyleValueError(key, text);
    patch[prop] = value;
  }
  return { patch, others };
}

/** ADR-258 후속: a ColorWheel's Styles keys that are its `size`. */
const COLOR_WHEEL_STYLE_PROPS: ReadonlySet<string> = new Set([
  "width",
  "height",
]);

/** A ColorWheel shows its diameter as its width and height (the box both consumers draw). */
const colorWheelStyle = (props: Record<string, unknown>) => {
  const diameter = `${catalogColorWheelDiameter(props.size)}px`;
  return { width: diameter, height: diameter };
};

function propsOf(workspace: CatalogWorkspace, target: EditTarget) {
  try {
    const contract = catalogEditContract(
      workspace.runtime.graph,
      workspace.readModel,
      target,
    );
    return {
      type: contract.type || undefined,
      props: Object.fromEntries(
        contract.fields.map((field) => [field.key, field.currentValue]),
      ) as Record<string, unknown>,
    };
  } catch {
    return { type: undefined, props: {} };
  }
}

/** The effective CSS view of a drawn record (undefined without a record). */
function effectiveOf(workspace: CatalogWorkspace, id: string | null) {
  const record = id ? workspace.root.domInputs.get(id) : undefined;
  if (!record) return undefined;
  // (What the sheet's `[data-*]` block draws for an owner-derived prop — a field's own Button at its
  //  size's corner — is the drawn value, as on the Canvas: `catalogDerivedRestVisual`.)
  // (A field box's corner · minimum height are the ones it draws — the Group the Input rule's, the
  //  Input in it none: `catalogDrawnFieldBoxVisual`.)
  const rest = {
    ...catalogDerivedRestVisual(workspace.root, record),
    ...catalogDrawnFieldBoxVisual(workspace.root, record),
  };
  const style = catalogEffectiveStyle(
    Object.keys(rest).length
      ? ({
          ...record,
          visual: { ...record.visual, ...rest },
        } as typeof record)
      : record,
  );
  // Where the Canvas layout lays more over the record than its box model holds (a field's box
  //  Group · the Input in it, a rule's gap longhand, a part rule's border, a component's placement),
  //  the panel shows the drawn padding · gap · border · height — the model the Canvas spacing
  //  handles read too (`catalogDrawnBoxDelta`).
  const drawn = catalogDrawnBoxDelta(workspace.root, record);
  if (drawn?.padding) {
    const px = (value: unknown) =>
      typeof value === "number" ? `${value}px` : String(value);
    style.paddingTop = px(drawn.padding.top);
    style.paddingRight = px(drawn.padding.right);
    style.paddingBottom = px(drawn.padding.bottom);
    style.paddingLeft = px(drawn.padding.left);
    if (drawn.borderWidth !== undefined)
      style.borderWidth = px(drawn.borderWidth);
    // (The flow it draws in: a field's box Group lays its row out from `catalogFieldBoxStyle`, not a
    //  template layout — 사용자 2026-11-13 「DatePicker 의 group 는 flex 도 되어 있지 않다」.)
    if (drawn.display !== undefined) style.display = drawn.display;
    if (drawn.flexDirection !== undefined)
      style.flexDirection = drawn.flexDirection;
    if (drawn.alignItems !== undefined) style.alignItems = drawn.alignItems;
    if (drawn.height !== undefined) style.height = px(drawn.height);
    // (A flex box draws one gap — its main axis. A grid's row · column gaps stay the record's
    //  longhands; a gap the record already holds stays as the view reads it.)
    if (
      drawn.gap !== undefined &&
      String(drawn.display ?? "").includes("flex") &&
      drawn.gap !== catalogBoxModel(record).gap
    ) {
      style.gap = px(drawn.gap);
      style.columnGap = px(drawn.gap);
      style.rowGap = px(drawn.gap);
    }
  }
  return style;
}

/**
 * The paint a field box draws where it is not the record's own rule's (`catalogFieldBoxRole`): the
 * box Group the Input rule's resting background · border at the field's size and state, the Input
 * laid into it none. The color fields read it after the authored value, before the record's rule.
 */
function drawnPaintOf(
  workspace: CatalogWorkspace,
  id: string | null,
): ElementStyleContext["drawnPaint"] {
  const record = id ? workspace.root.domInputs.get(id) : undefined;
  const role = record && catalogFieldBoxRole(workspace.root, record);
  if (!role) return undefined;
  if (role === "laid")
    return { backgroundColor: "transparent", borderColor: "transparent" };
  const paint = resolveStylePanelCatalogPaint(
    "Input",
    role.size,
    role.props,
    {},
  );
  return {
    ...(paint?.backgroundColor
      ? { backgroundColor: paint.backgroundColor }
      : {}),
    ...(paint?.borderColor ? { borderColor: paint.borderColor } : {}),
  };
}

/** The drawn font size of a record (a px line height is a ratio to it). */
function fontSizeOf(workspace: CatalogWorkspace, identity: string | undefined) {
  const record = identity ? workspace.root.domInputs.get(identity) : undefined;
  const size = record?.derivedProps?.fontSize ?? record?.visual.fontSize;
  return typeof size === "number" ? size : undefined;
}

/**
 * ADR-319 Phase 3 — the fields whose drag changes a box's size or its content's width (the text
 * keeps its glyphs: the held paragraphs are laid out again at each width).
 */
const SIZE_PREVIEW_PROPERTIES: ReadonlySet<string> = new Set([
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxWidth",
  "maxHeight",
  "flexBasis",
  "flexGrow",
  "flexShrink",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "margin",
  "marginTop",
  "marginRight",
  "marginBottom",
  "marginLeft",
  "gap",
  "rowGap",
  "columnGap",
  "borderWidth",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "left",
  "top",
  "right",
  "bottom",
]);

/**
 * ADR-248 Phase 4e-4d: the Styles panel host over the catalog workspace — the selection and
 * breakpoint are the session's, a section reads the selected target's authored typed fields as
 * CSS (`catalogStyleView`, the breakpoint layer over the base), and every edit is one `setFields`
 * step on the selected targets at the session breakpoint (`catalogStyleWritesOf`). A value the
 * typed field cannot hold is refused with a toast. A drag (scrub, slider, picker) previews its
 * value on the Canvas through `previewRecord` — layout included, no history — and the release
 * commits it; the old Canvas presentation channel is not used.
 */
export function createCatalogStylesHost(
  workspace: CatalogWorkspace,
): StylesHost {
  const selection = () => workspace.session.getSnapshot().selection;
  /**
   * The layers the panel shows for a target (`useElementStyleContext`): an instance's own, else
   * its component's — an edit builds on them, so adding a layer keeps the component's.
   */
  const fillsOf = (target: EditTarget): FillItem[] => {
    const own = workspace.readModel.ownFields(target);
    const background = catalogAuthoredValues(own.visual).backgroundColor;
    const master = masterTargetOf(workspace, target);
    return resolveElementFills({
      fills: (panelFillItems(own.fills) ??
        (master
          ? panelFillItems(workspace.readModel.ownFields(master).fills)
          : undefined)) as FillItem[] | undefined,
      props: {
        style: {
          backgroundColor:
            typeof background === "string" ? background : undefined,
        },
      },
    });
  };
  /**
   * What a drag previews per record (keys of successive previews add up while the preview is on
   * the record — a step that planned it, or a gesture let go without a commit, starts afresh); an
   * edit or another selection puts the records' own values back.
   */
  const previewed = new Map<string, CatalogRecordPreview>();
  const heldPreview = (id: string): CatalogRecordPreview | undefined =>
    workspace.root.previewing(id) ? previewed.get(id) : undefined;
  /** Counts the ends of drags (a commit, a cancel): a preview waiting for its frame is stale. */
  let previewEpoch = 0;
  /**
   * ADR-319 Phase 3 — a size · spacing field's drag keeps the text measure's paragraphs while it
   * previews (`workspace.holdMeasureParagraphs`); released when its previews end (commit · cancel).
   * A drag of another field (a font size — the glyphs change) does not hold.
   */
  let releaseMeasure: (() => void) | undefined;
  const endPreviews = (keep?: ReadonlySet<string>) => {
    for (const id of [...previewed.keys()]) {
      if (keep?.has(id)) continue;
      previewed.delete(id);
      // A commit that replaced the record already won; this restores one it did not touch.
      workspace.root.previewRecord(id);
    }
    if (!previewed.size) {
      const release = releaseMeasure;
      releaseMeasure = undefined;
      release?.();
    }
  };
  const run = (
    build: () => Parameters<typeof workspace.execute>[0] | undefined,
  ) => {
    try {
      runBuiltCatalogCommand(workspace, build);
    } finally {
      previewEpoch += 1;
      endPreviews();
    }
  };
  /** The selection's (or `subset`'s) style edit as one command (undefined = nothing to write). */
  /**
   * A track with no item that becomes Hug keeps its drawn size as its minimum (CSS `auto` of an
   * empty track is 0 — it would collapse and the label read 「0 Hug」).
   */
  const emptyHugKeepsSize = (
    gridId: string,
    edits: readonly StylesGridTrackEdit[],
  ): readonly StylesGridTrackEdit[] => {
    if (!edits.some((edit) => edit.hugged?.length)) return edits;
    const records = workspace.root.domInputs;
    const grid = records.get(gridId);
    const rect = grid && workspace.root.getGeometry([gridId]).get(gridId);
    if (!grid || !rect || !catalogHasDisplayedLayout(grid, records))
      return edits;
    const flow = grid.children.filter((child) => {
      const record = records.get(child);
      return !!record && catalogParticipatesInFlow(record);
    });
    const boxes = workspace.root.getGeometry(flow);
    const model = catalogBoxModel(grid);
    const n = (value: unknown) => (typeof value === "number" ? value : 0);
    const border = n(model.borderWidth);
    const left = border + n(model.padding?.left);
    const top = border + n(model.padding?.top);
    const gap = lengthPx(model.gap) ?? 0;
    const layout = gridLayout({
      content: {
        x: rect.x + left,
        y: rect.y + top,
        width: Math.max(
          0,
          rect.width - left - border - n(model.padding?.right),
        ),
        height: Math.max(
          0,
          rect.height - top - border - n(model.padding?.bottom),
        ),
      },
      columns: grid.layout.gridTemplateColumns as string | undefined,
      rows: grid.layout.gridTemplateRows as string | undefined,
      columnGap: lengthPx(grid.layout.columnGap) ?? gap,
      rowGap: lengthPx(grid.layout.rowGap) ?? gap,
      items: flow.map(
        (child) => boxes.get(child) ?? { x: 0, y: 0, width: 0, height: 0 },
      ),
      lines: flow.map((child) => {
        const itemLayout = records.get(child)!.layout;
        return {
          column: itemLayout.gridColumnStart,
          row: itemLayout.gridRowStart,
          columnEnd: itemLayout.gridColumnEnd,
          rowEnd: itemLayout.gridRowEnd,
        };
      }),
      fallbackHeight: 0,
      appendRow: false,
    });
    return edits.map((edit) => {
      if (!edit.hugged?.length) return edit;
      const tracks = gridTrackList(edit.template);
      const sizes =
        edit.axis === "column" ? layout.tracks.columns : layout.tracks.rows;
      if (!tracks) return edit;
      let changed = false;
      for (const index of edit.hugged) {
        const track = tracks[index];
        const size = sizes[index]?.size;
        const taken = layout.areas.some((area) =>
          edit.axis === "column"
            ? index >= area.column && index < area.column + area.columnSpan
            : index >= area.row && index < area.row + area.rowSpan,
        );
        if (!track || taken || !size || track.kind !== "hug") continue;
        tracks[index] = gridTrackWithLimit(track, "min", Math.round(size));
        changed = true;
      }
      return changed
        ? { ...edit, template: gridTrackListTemplate(tracks) }
        : edit;
    });
  };

  const styleCommandOf = (
    styles: Record<string, string>,
    subset?: ReturnType<typeof selection>,
  ): CatalogCommand | undefined => {
    {
      const items = subset ?? selection();
      if (!items.length || !Object.keys(styles).length) return undefined;
      const targets = items.map((item) => item.target);
      // Left · Top · Right · Bottom are layout insets for every box (ADR-275 — an authored absolute
      // box's position too).
      let fields = styles;
      const commands: CatalogCommand[] = [];
      // ADR-275 사용자 결정 2 — an absolute box's Center axis owns its margins: a margin value on
      // that axis is refused here too (the Canvas spacing handles and style paste use this path).
      for (const item of items) {
        const record = workspace.root.domInputs.get(item.identity);
        if (record?.layout.position !== "absolute") continue;
        const constraint = catalogReadPositionConstraint(record.layout);
        for (const [key, value] of Object.entries(styles)) {
          if (String(value).trim() === "") continue;
          const axis =
            key === "marginLeft" || key === "marginRight"
              ? "x"
              : key === "marginTop" || key === "marginBottom"
                ? "y"
                : key === "margin"
                  ? constraint.x === "center"
                    ? "x"
                    : "y"
                  : undefined;
          if (axis && constraint[axis] === "center")
            throw new CatalogStyleValueError(key, value);
        }
      }
      const patchProps = (patch: Record<string, unknown>) => {
        if (!Object.keys(patch).length) return;
        const command = catalogSemanticPatchCommand(
          targets,
          patch,
          (key) => workspace.readModel.propSource(targets[0]!, key).value,
        );
        if (command) commands.push(command);
      };
      // ADR-257 사용자 결정 2: a Column's Styles width · min · max is its S2 column width (the
      // column's track in every row of its Table), not its own box.
      if (
        items.every((item) => propsOf(workspace, item.target).type === "Column")
      ) {
        const { patch, others } = splitPropStyles(
          fields,
          (key) => (COLUMN_STYLE_PROPS.has(key) ? key : undefined),
          (key, _prop, text) => catalogColumnStyleValue(text, key !== "width"),
        );
        patchProps(patch);
        fields = others;
      }
      // ADR-318 후속: a Resizable Panel's size · min · max on its Group's axis are its share props.
      const panelAxes = items.map((item) =>
        resizablePanelSizeAxis(
          workspace,
          workspace.root.domInputs.get(item.identity),
        ),
      );
      const panelAxis = panelAxes[0];
      if (panelAxis && panelAxes.every((axis) => axis === panelAxis)) {
        const keys = RESIZABLE_PANEL_STYLE_PROPS[panelAxis];
        const { patch, others } = splitPropStyles(
          fields,
          (key) => keys[key],
          (_key, prop, text) =>
            catalogResizablePanelStyleValue(
              prop as ResizablePanelSizeProp,
              text,
            ),
        );
        patchProps(patch);
        fields = others;
      }
      // ADR-258 후속: a ColorWheel's Styles width · height is its S2 `size` (the diameter).
      if (
        items.every(
          (item) => propsOf(workspace, item.target).type === "ColorWheel",
        )
      ) {
        const { patch: box, others } = splitPropStyles(
          fields,
          (key) => (COLOR_WHEEL_STYLE_PROPS.has(key) ? key : undefined),
          (_key, _prop, text) => catalogColorWheelStyleValue(text),
        );
        if (Object.keys(box).length)
          patchProps({
            size: catalogColorWheelSizeOfBox(
              box.width as number | undefined,
              box.height as number | undefined,
            ),
          });
        fields = others;
      }
      if (Object.keys(fields).length) {
        const breakpoint = workspace.session.getSnapshot().breakpoint;
        // A border edit adds the axes a box lacks (`catalogBorderCompanionWrites`): each box is
        // read on its own, and without the drag's preview — that already shows those axes, and a
        // width saved without a color is one neither consumer can draw.
        const border = Object.keys(fields).some((key) =>
          key.startsWith("border"),
        );
        for (const group of border ? items.map((item) => [item]) : [items])
          commands.push(
            setFields({
              targets: group.map((item) => item.target),
              ...(breakpoint === "desktop" ? {} : { breakpoint }),
              ...catalogStyleWritesOf(fields, {
                fontSize: fontSizeOf(workspace, items[0].identity),
                visual: workspace.root.recordBeforePreview(group[0]!.identity)
                  ?.visual,
              }),
              label: "Edit style",
            } as Parameters<typeof setFields>[0]),
          );
        // A glyph's Font Size is its one size (`glyphSize.ts`): the authored px box would win over
        // it, so it goes — unless this write is the box itself.
        if (
          "fontSize" in fields &&
          !("width" in fields) &&
          !("height" in fields)
        ) {
          const glyphs = items.filter((item) =>
            catalogIsGlyphRecord(workspace.root.domInputs.get(item.identity)),
          );
          if (glyphs.length)
            commands.push(
              catalogGlyphBoxClearCommand({
                targets: glyphs.map((item) => item.target),
                breakpoint,
              }),
            );
        }
        // ADR-299 사용자 결정 3 — a range-formatted text written as a whole (not in the editor):
        // the node's value wins everywhere, so the runs' value of that axis goes (Figma's Mixed).
        const axes = Object.keys(fields).filter(isTextRunMarkKey);
        if (axes.length)
          for (const item of items) {
            const record = workspace.root.domInputs.get(item.identity);
            const written = (record?.templateProps ?? record?.props)?.children;
            if (!isRichText(written)) continue;
            commands.push(
              setFields({
                targets: [item.target],
                props: {
                  children: {
                    kind: "set",
                    value: clearTextRunMarks(
                      written,
                      0,
                      richTextPlain(written).length,
                      axes,
                    ),
                  },
                },
              }),
            );
          }
      }
      // A value set back to what showed leaves no override (사용자 결정 2026-11-11).
      return catalogDropRestoredWrites(workspace.root, items, (reader) => ({
        label: "Edit style",
        ops: commands.flatMap((command) => command(reader).ops),
      }));
    }
  };
  const writeStyles = (styles: Record<string, string>) =>
    run(() => styleCommandOf(styles));
  const measured = (identity: string) =>
    workspace.root.getGeometry([identity]).get(identity);
  /** The selection's prop patch as one command (undefined = nothing to write). */
  const propsCommandOf = (
    patch: Record<string, unknown>,
  ): CatalogCommand | undefined => {
    const items = selection();
    if (!items[0]) return undefined;
    // ADR-251: an items wrapper's prop write (its Direction = `orientation`) goes to its group.
    const targets = new Map<string, EditTarget>();
    for (const item of items) {
      const target =
        orientationOwnerTargetOf(workspace, item.identity) ?? item.target;
      targets.set(JSON.stringify(target), target);
    }
    const first = [...targets.values()][0];
    return (
      catalogSemanticPatchCommand(
        [...targets.values()],
        patch,
        (key) => workspace.readModel.propSource(first, key).value,
      ) ?? undefined
    );
  };
  const writeProps = (patch: Record<string, unknown>) =>
    run(() => propsCommandOf(patch));

  /** One selection item as the style actions read it (authored at the breakpoint, effective record). */
  const snapshotOf = (
    first: ReturnType<typeof selection>[number],
  ): StylesTargetSnapshot => {
    const own = workspace.readModel.ownFields(first.target);
    const breakpoint = workspace.session.getSnapshot().breakpoint;
    const fontSize = fontSizeOf(workspace, first.identity);
    // An instance: its component's values under its own (as `useElementStyleContext` reads).
    const master = masterTargetOf(workspace, first.target);
    const view = (fields: typeof own) =>
      catalogStyleView(catalogFieldsAt(fields, breakpoint), { fontSize });
    const owned = propsOf(workspace, first.target);
    const ownerTarget = orientationOwnerTargetOf(workspace, first.identity);
    const style: Record<string, unknown> = {
      ...(master ? view(workspace.readModel.ownFields(master)) : {}),
      ...view(own),
      // ADR-257: a Column's width fields show its S2 width props (what its Styles edit writes).
      ...(owned.type === "Column"
        ? Object.fromEntries(
            [...COLUMN_STYLE_PROPS].flatMap((key) => {
              const value = owned.props[key];
              return typeof value === "number"
                ? [[key, `${value}px`]]
                : typeof value === "string"
                  ? [[key, value]]
                  : [];
            }),
          )
        : {}),
      ...(owned.type === "ColorWheel" ? colorWheelStyle(owned.props) : {}),
    };
    const effective = effectiveOf(workspace, first.identity);
    const panel = resizablePanelView(
      workspace,
      workspace.root.domInputs.get(first.identity),
      owned.props,
    );
    if (panel) {
      Object.assign(style, panel.style);
      if (effective && panel.effective) effective[panel.axis] = panel.effective;
    }
    return {
      id: first.identity,
      type: owned.type,
      props: ownerTarget
        ? {
            ...owned.props,
            orientation: propsOf(workspace, ownerTarget).props.orientation,
          }
        : owned.props,
      style,
      effective,
    };
  };

  const host: StylesHost = {
    useSelectedId: () =>
      useCatalogSession((state) => state.selection[0]?.identity ?? null),
    readSelectedId: () => selection()[0]?.identity ?? null,
    useActiveBreakpoint: () => useCatalogSession((state) => state.breakpoint),
    useElementStyleContext(id: string | null): ElementStyleContext {
      const { target, own } = useOwnFieldsOf(workspace, id);
      const master = useMasterFieldsOf(workspace, target);
      const breakpoint = useCatalogSession((state) => state.breakpoint);
      const contract = useCatalogEditContract(target);
      // ADR-251: an items wrapper shows its group's `orientation` as its Direction.
      const ownerTarget = useMemo(
        () => orientationOwnerTargetOf(workspace, id),
        [id],
      );
      const ownerContract = useCatalogEditContract(ownerTarget);
      // The drawn record follows every step and root replacement (breakpoint · project).
      const version = useCatalogLayoutVersion(workspace);
      const effective = useMemo(
        () => effectiveOf(workspace, id),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read per layout version
        [id, version],
      );
      const drawnPaint = useMemo(
        () => drawnPaintOf(workspace, id),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read per layout version
        [id, version],
      );
      return useMemo(() => {
        const props = Object.fromEntries(
          contract.fields.map((field) => [field.key, field.currentValue]),
        ) as Record<string, unknown>;
        if (ownerTarget)
          props.orientation = ownerContract.fields.find(
            (field) => field.key === "orientation",
          )?.currentValue;
        const fontSize = fontSizeOf(workspace, id ?? undefined);
        // An instance shows its component's values under its own (the render merges them so).
        const view = (fields: typeof own) =>
          fields
            ? catalogStyleView(catalogFieldsAt(fields, breakpoint), {
                fontSize,
              })
            : {};
        const fill = {
          ...(master ? catalogFillAt(master, breakpoint) : undefined),
          ...(own ? catalogFillAt(own, breakpoint) : undefined),
        };
        const style: Record<string, unknown> | undefined =
          own || master
            ? {
                ...view(master),
                ...view(own),
                ...(contract.type === "ColorWheel"
                  ? colorWheelStyle(props)
                  : {}),
              }
            : undefined;
        // ADR-318 후속: a Resizable Panel's size fields on its Group's axis are its share props.
        const record = id ? workspace.root.domInputs.get(id) : undefined;
        const panel = resizablePanelView(workspace, record, props);
        return {
          authoredPosition: record?.authoredLayout?.position,
          style: panel && style ? { ...style, ...panel.style } : style,
          effective:
            panel?.effective && effective
              ? { ...effective, [panel.axis]: panel.effective }
              : effective,
          ...(panel ? { resizableAxis: panel.axis } : {}),
          ...(drawnPaint ? { drawnPaint } : {}),
          type: contract.type || undefined,
          size: typeof props.size === "string" ? props.size : undefined,
          sizing: Object.keys(fill).length ? fill : undefined,
          fills: panelFillItems(own?.fills) ?? panelFillItems(master?.fills),
          props,
        };
      }, [
        breakpoint,
        contract,
        id,
        own,
        master,
        ownerTarget,
        ownerContract,
        effective,
      ]);
    },
    readSelectedTarget(): StylesTargetSnapshot {
      const first = selection()[0];
      if (!first) return { id: null, type: undefined, style: {}, props: {} };
      return snapshotOf(first);
    },
    updateFlexStyles(styles) {
      const items = selection();
      if (!items.length) return;
      // Each target keeps its own `inline-flex` (authored, else the drawn record's): `flex` would turn
      // its outer box block and drop it to its own line. Any other display becomes `flex`.
      const keeps = items.map((item) => {
        const { style, effective } = snapshotOf(item);
        const display =
          typeof style.display === "string" && style.display
            ? style.display
            : effective?.display;
        return display === "inline-flex";
      });
      if (keeps.every((keep) => keep === keeps[0])) {
        host.updateStyles(keeps[0] ? styles : { display: "flex", ...styles });
        return;
      }
      run(() => {
        const commands = [
          styleCommandOf(
            styles,
            items.filter((_, index) => keeps[index]),
          ),
          styleCommandOf(
            { display: "flex", ...styles },
            items.filter((_, index) => !keeps[index]),
          ),
        ].filter((command): command is CatalogCommand => !!command);
        if (!commands.length) return undefined;
        return ((reader) => ({
          label: "Edit style",
          ops: commands.flatMap((command) => command(reader).ops),
        })) satisfies CatalogCommand;
      });
    },
    updateStyle: (property, value) => writeStyles({ [property]: value }),
    updateStyles: writeStyles,
    previewStyle(property, value) {
      const items = selection();
      endPreviews(new Set(items.map((item) => item.identity)));
      if (SIZE_PREVIEW_PROPERTIES.has(property))
        releaseMeasure ??= workspace.holdMeasureParagraphs();
      for (const item of items) {
        const record = workspace.root.domInputs.get(item.identity);
        if (!record) continue;
        // ADR-318 후속: a Panel's size on its Group's axis previews its share as its grow (the
        // Canvas size handle's way — `canvasGesture` `resizablePanelShareOf`).
        if (resizablePanelSizeAxis(workspace, record) === property) {
          const share = catalogResizablePanelStyleValue("defaultSize", value);
          if (typeof share !== "number") continue;
          const group = workspace.root.domInputs.get(record.parentId);
          const grow = catalogResizablePreviewGrow(
            share,
            (group?.children ?? [])
              .filter((id) => id !== record.id)
              .map((id) => workspace.root.domInputs.get(id)?.derivedProps),
          );
          const next: CatalogRecordPreview = {
            layout: { flexGrow: String(grow) },
          };
          previewed.set(item.identity, next);
          workspace.root.previewRecord(item.identity, next);
          continue;
        }
        let writes;
        try {
          // (The record's own values, as the commit reads them: a border companion fills only an
          // axis the node does not have — a width drag kept the default grey color and a color
          // pick the default 1px width otherwise, 2026-10-15.)
          writes = catalogStyleWritesOf(
            { [property]: value },
            {
              fontSize: fontSizeOf(workspace, item.identity),
              visual: record.visual,
            },
          );
        } catch {
          continue; // a value the typed field cannot hold mid-drag: the commit reports it
        }
        const patch = catalogStylePreviewPatch(writes, {
          fontSize: fontSizeOf(workspace, item.identity),
          tokenValue: ({ tokenId }) => {
            const token = workspace.runtime.graph.getToken(tokenId);
            return token && catalogTokenValue(token, workspace.root.colorMode);
          },
        });
        // Font tokens carry a paired auto line height (ADR-298 D4); preview the
        // same ratio that the resolver commits, rather than the previous font's ratio.
        const fontWrite = writes.visual?.fontSize;
        const fontSize = patch.visual?.fontSize;
        if (
          fontWrite?.kind === "set" &&
          typeof fontSize === "number" &&
          fontSize > 0
        ) {
          const line = snapshotOf(item).style.lineHeight;
          const lineUse =
            typeof line === "string" ? panelTokenUse(line) : undefined;
          const lineToken =
            lineUse && workspace.runtime.graph.getToken(lineUse.tokenId);
          let linePx =
            lineToken && catalogTokenValue(lineToken, workspace.root.colorMode);
          if (
            line === undefined &&
            typeof fontWrite.value === "object" &&
            fontWrite.value &&
            "tokenId" in fontWrite.value
          ) {
            const ref = workspace.runtime.graph.getToken(
              fontWrite.value.tokenId,
            )?.ref;
            const name =
              ref && /^\{typography\.(text-[a-z0-9-]+)\}$/.exec(ref)?.[1];
            if (name)
              linePx = readThemeTokenValue(
                `{typography.${name === "text-md" ? "text-base" : name}--line-height}`,
                "number",
                workspace.root.colorMode,
              );
          }
          if (typeof linePx === "number")
            patch.visual!.lineHeight = linePx / fontSize;
        }
        if (!Object.keys(patch).length) continue;
        const held = heldPreview(item.identity) ?? {};
        const next: CatalogRecordPreview = {
          ...held,
          visual: { ...held.visual, ...patch.visual },
          sizing: { ...held.sizing, ...patch.sizing },
          layout: { ...held.layout, ...patch.layout },
        };
        previewed.set(item.identity, next);
        workspace.root.previewRecord(item.identity, next);
      }
    },
    updateProperty: (key, value) => writeProps({ [key]: value }),
    updateProperties: writeProps,
    updatePropertiesWithStyles: (patch, styles) =>
      run(() => {
        const commands = [propsCommandOf(patch), styleCommandOf(styles)].filter(
          (command): command is CatalogCommand => command !== undefined,
        );
        if (!commands.length) return undefined;
        return ((reader) => ({
          label: "Edit property",
          ops: commands.flatMap((command) => command(reader).ops),
        })) satisfies CatalogCommand;
      }),
    useParentId(id) {
      const version = useCatalogLayoutVersion(workspace);
      return useMemo(
        () => parentRecordOf(workspace, id)?.id ?? null,
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read per layout version
        [id, version],
      );
    },
    useTextRunAxes(id) {
      const version = useCatalogLayoutVersion(workspace);
      return useMemo(() => {
        const record = id ? workspace.root.domInputs.get(id) : undefined;
        return textRunAxesOf(
          (record?.templateProps ?? record?.props)?.children,
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read per layout version
      }, [id, version]);
    },
    useParentFontSize(id) {
      const version = useCatalogLayoutVersion(workspace);
      return useMemo(
        () => (id ? workspace.root.parentFontSize(id) : undefined),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read per layout version
        [id, version],
      );
    },
    useParentLayout(id) {
      const version = useCatalogLayoutVersion(workspace);
      return useMemo(() => {
        // (A `display: contents` parent — a RAC trigger · Autocomplete — has no box: its children
        // are its own parent's items, as in CSS.)
        let parent = parentRecordOf(workspace, id);
        let box = parent && catalogBoxModel(parent);
        while (parent && box?.display === "contents") {
          parent = parentRecordOf(workspace, parent.id);
          box = parent && catalogBoxModel(parent);
        }
        if (!parent || !box) return { display: "block", flexDirection: "row" };
        return {
          display: box.display,
          flexDirection: box.flexDirection ?? "row",
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read per layout version
      }, [id, version]);
    },
    useLayoutValue(id, key) {
      return useCatalogLayoutValue(workspace, id, key);
    },
    applySizing(selectedId, edit) {
      run(() => {
        const items = selection();
        if (!items.length || items[0].identity !== selectedId) return undefined;
        const targets = items.map((item) => item.target);
        /** A size edit that is one prop: a reset clears it, a length `parse`s (null refuses). */
        const sizingProp = (prop: string, parse: (text: string) => unknown) => {
          const value =
            edit.mode === "reset"
              ? undefined
              : edit.mode === "css"
                ? parse(edit.value ?? "")
                : null;
          if (value === null)
            throw new CatalogStyleValueError(
              edit.axis,
              edit.value ?? edit.mode,
            );
          return (
            catalogSemanticPatchCommand(
              targets,
              { [prop]: value },
              (key) => workspace.readModel.propSource(targets[0]!, key).value,
            ) ?? undefined
          );
        };
        // ADR-258 후속: a ColorWheel's width · height is its `size` — a length or a reset writes
        // it; Fill has no meaning for the diameter square (refused, as S2 sizes it from `size`).
        if (
          items.every(
            (item) => propsOf(workspace, item.target).type === "ColorWheel",
          )
        )
          return sizingProp("size", catalogColorWheelStyleValue);
        // ADR-318 후속: a Resizable Panel's size on its Group's axis is its `defaultSize` (a % — Fill
        // has no meaning: the share is the fill); the other axis is the Group's (refused).
        const panelAxis = resizablePanelSizeAxis(
          workspace,
          workspace.root.domInputs.get(items[0]!.identity),
        );
        if (panelAxis) {
          if (edit.axis !== panelAxis)
            throw new CatalogStyleValueError(
              edit.axis,
              edit.value ?? edit.mode,
            );
          return sizingProp("defaultSize", (text) =>
            catalogResizablePanelStyleValue("defaultSize", text),
          );
        }
        return catalogSizingCommand({
          targets,
          own: (target) => workspace.readModel.ownFields(target),
          breakpoint: workspace.session.getSnapshot().breakpoint,
          edit,
        });
      });
    },
    applyRatio(selectedId, value) {
      const items = selection();
      if (!items.length || items[0].identity !== selectedId)
        return "selection-changed";
      const identities = new Map(
        items.map((item) => [targetKey(item.target), item.identity]),
      );
      const command = catalogRatioCommand({
        graph: workspace.runtime.graph,
        targets: items.map((item) => item.target),
        own: (target) => workspace.readModel.ownFields(target),
        breakpoint: workspace.session.getSnapshot().breakpoint,
        value,
        measured: (target) => {
          const identity = identities.get(targetKey(target));
          return identity ? measured(identity) : undefined;
        },
      });
      if (typeof command === "string") return command;
      run(() => command);
      return null;
    },
    applyAbsolute(selectedId, on, position) {
      const items = selection();
      if (!items.length || items[0].identity !== selectedId)
        return "selection-changed";
      const command = catalogAbsoluteCommand({
        items,
        on,
        ...(position ? { position } : {}),
        breakpoint: workspace.session.getSnapshot().breakpoint,
        root: workspace.root,
        graph: workspace.runtime.graph,
        own: (target) => workspace.readModel.ownFields(target),
        newId: workspace.newId,
      });
      if (typeof command === "string") return command;
      run(() => command);
      return null;
    },
    applyPosition(selectedId, change) {
      const items = selection();
      if (!items.length || items[0].identity !== selectedId)
        return "selection-changed";
      const command = catalogPositionChangeCommand({
        items,
        change,
        breakpoint: workspace.session.getSnapshot().breakpoint,
        root: workspace.root,
      });
      if (typeof command === "string") return command;
      if (command) run(() => command);
      return null;
    },
    applyGridTracks(selectedId, requested) {
      run(() => {
        const items = selection();
        if (items.length !== 1 || items[0].identity !== selectedId)
          return undefined;
        const edits = emptyHugKeepsSize(items[0].identity, requested);
        const template_ = styleCommandOf(
          Object.fromEntries(
            edits.map((edit) => [
              edit.axis === "column"
                ? "gridTemplateColumns"
                : "gridTemplateRows",
              edit.template,
            ]),
          ),
          items,
        );
        if (!template_) return undefined;
        const commands: CatalogCommand[] = [template_];
        const records = workspace.root.domInputs;
        const breakpoint = workspace.session.getSnapshot().breakpoint;
        const clear: WriteValue<string> =
          breakpoint === "desktop"
            ? { kind: "remove" }
            : { kind: "set", value: "auto" };
        const children = edits.some(
          (edit) => edit.removed.length || edit.order || edit.hugged?.length,
        )
          ? (records.get(items[0].identity)?.children ?? [])
          : [];
        // A track delete removes the items only in it (Figma), placed as CSS places them.
        const grid = records.get(items[0].identity);
        const displayed = !!grid && catalogHasDisplayedLayout(grid, records);
        const flow = children.filter((child) => {
          const record = records.get(child);
          return displayed && !!record && catalogParticipatesInFlow(record);
        });
        const deleted = new Set<string>();
        const deletes = edits.filter((edit) => edit.deleteContents);
        if (deletes.length) {
          const gridLayout = records.get(items[0].identity)?.layout;
          const columns =
            gridTrackList(String(gridLayout?.gridTemplateColumns ?? ""))
              ?.length ?? 1;
          const removedOf = (axis: "column" | "row") =>
            deletes.find((edit) => edit.axis === axis)?.removed;
          for (const index of gridItemsInRemovedTracks(
            flow.map((child) => {
              const layout = records.get(child)!.layout;
              return {
                column: layout.gridColumnStart,
                row: layout.gridRowStart,
                columnEnd: layout.gridColumnEnd,
                rowEnd: layout.gridRowEnd,
              };
            }),
            columns,
            { column: removedOf("column"), row: removedOf("row") },
          ))
            deleted.add(flow[index]!);
        }
        // Authored lines still follow the track structure on hidden children. Only occupancy
        // (deletion and Hug sizing) excludes them; hiding must not freeze their line indices.
        for (const child of children) {
          if (deleted.has(child)) continue;
          const record = records.get(child);
          const item = workspace.itemOfRecord(child);
          if (!record || !item || catalogIsOutOfFlow(record)) continue;
          const layout: Partial<Record<LayoutField, WriteValue<string>>> = {};
          for (const { axis, removed, order } of edits) {
            const startKey =
              axis === "column" ? "gridColumnStart" : "gridRowStart";
            const endKey = axis === "column" ? "gridColumnEnd" : "gridRowEnd";
            const lines = {
              start: record.layout[startKey],
              end: record.layout[endKey],
            };
            const edit = order
              ? gridLinesAfterTrackMove(lines, order)
              : gridLinesAfterTrackRemoval(lines, removed);
            if (!edit) continue;
            if (edit.start !== undefined)
              layout[startKey] =
                edit.start === null
                  ? clear
                  : { kind: "set", value: String(edit.start) };
            if (edit.span !== undefined)
              layout[endKey] =
                edit.span === null
                  ? clear
                  : { kind: "set", value: `span ${edit.span}` };
          }
          if (Object.keys(layout).length)
            commands.push(
              setFields({ targets: [item.target], breakpoint, layout }),
            );
        }
        // A track that becomes Hug (Figma): its items that filled it keep their drawn size.
        const hugs = edits.filter((edit) => edit.hugged?.length);
        if (hugs.length) {
          const gridLayout = records.get(items[0].identity)?.layout;
          const columns =
            gridTrackList(String(gridLayout?.gridTemplateColumns ?? ""))
              ?.length ?? 1;
          const { cells } = gridPlacement(
            flow.map((child) => {
              const layout = records.get(child)!.layout;
              return {
                column: layout.gridColumnStart,
                row: layout.gridRowStart,
                columnEnd: layout.gridColumnEnd,
                rowEnd: layout.gridRowEnd,
              };
            }),
            columns,
          );
          const geometry = workspace.root.getGeometry(flow);
          flow.forEach((child, index) => {
            const area = cells[index];
            const record = records.get(child);
            const item = workspace.itemOfRecord(child);
            const rect = geometry.get(child);
            if (!area || !record || !item || !rect) return;
            const styles: Record<string, string> = {};
            for (const { axis, hugged } of hugs) {
              const [start, span, key, size] =
                axis === "column"
                  ? [area.column, area.columnSpan, "width", rect.width]
                  : [area.row, area.rowSpan, "height", rect.height];
              if (span !== 1 || !hugged!.includes(start)) continue;
              if (typeof record.sizing?.[key] === "number") continue;
              styles[key] = `${Math.round(size)}px`;
            }
            const command = Object.keys(styles).length
              ? styleCommandOf(styles, [item])
              : undefined;
            if (command) commands.push(command);
          });
        }
        const removedTargets = [...deleted].flatMap((child) => {
          const item = workspace.itemOfRecord(child);
          return item ? [item.target] : [];
        });
        if (removedTargets.length)
          commands.push(
            removeTargets({ targets: removedTargets, newId: workspace.newId }),
          );
        return ((reader) => {
          // Each write plans on the ones before it (a breakpoint layer is a whole-field put).
          const stage = stageOver(reader);
          const ops = commands.flatMap((command) => {
            const plan = command(stage);
            stage.apply(plan.ops);
            return plan.ops;
          });
          return { label: "Edit grid", ops };
        }) satisfies CatalogCommand;
      });
    },
    readFills() {
      const first = selection()[0];
      return first ? fillsOf(first.target) : [];
    },
    updateFills(fills) {
      run(() => {
        const items = selection();
        if (!items.length) return undefined;
        // The panel built `fills` on the first element's layers: the others replay the change.
        const before = fillsOf(items[0].target);
        const commands = items.map((item, index) => {
          const next =
            index === 0
              ? fills
              : replayFillEdit(before, fills, fillsOf(item.target));
          return setWholeField({
            targets: [item.target],
            field: "fills",
            value: next.length ? panelFillLayers(next) : [],
            label: "Fill",
          });
        });
        const derived = setFields({
          targets: items.map((item) => item.target),
          visual: Object.fromEntries(
            FILL_DERIVED_STYLE_PROPS.map((key) => [key, { kind: "remove" }]),
          ),
        });
        return catalogDropRestoredWrites(workspace.root, items, (reader) => ({
          label: "Fill",
          ops: [
            ...commands.flatMap((command) => command(reader).ops),
            ...derived(reader).ops,
          ],
        }));
      });
    },
    previewFills(fills) {
      const items = selection();
      endPreviews(new Set(items.map((item) => item.identity)));
      const before = items[0] ? fillsOf(items[0].target) : [];
      items.forEach((item, index) => {
        if (!workspace.root.domInputs.has(item.identity)) return;
        const next =
          index === 0
            ? fills
            : replayFillEdit(before, fills, fillsOf(item.target));
        const preview: CatalogRecordPreview = {
          ...heldPreview(item.identity),
          fills: next.length
            ? panelResolvedFillLayers(next, workspace.root.colorMode)
            : [],
          omitVisual: FILL_DERIVED_STYLE_PROPS,
        };
        previewed.set(item.identity, preview);
        workspace.root.previewRecord(item.identity, preview);
      });
    },
    cancelPreview() {
      previewEpoch += 1;
      endPreviews();
    },
    previewEpoch: () => previewEpoch,
    resetFills() {
      run(() => {
        const targets = selection()
          .map((item) => item.target)
          .filter((target) => workspace.readModel.ownFields(target).fills);
        return targets.length
          ? setWholeField({
              targets,
              field: "fills",
              value: undefined,
              label: "Reset fill",
            })
          : undefined;
      });
    },
    useDirtyStyleProps(properties) {
      const id = useCatalogSession((state) => state.selection[0]?.identity);
      const breakpoint = useCatalogSession((state) => state.breakpoint);
      const { target, own } = useOwnFieldsOf(workspace, id ?? null);
      return useMemo(() => {
        if (!own || !target) return [];
        const dirty = catalogDirtyStyleProps(
          own,
          breakpoint,
          properties,
          workspace.componentPageBaseline(target),
        );
        // ADR-299 — a range's own value of a section axis is that section's edit too (the reset
        // takes it back, below).
        const runs = textRunAxesOf(ownChildrenValue(own)).filter(
          (key) => properties.includes(key) && !dirty.includes(key),
        );
        return runs.length ? [...dirty, ...runs] : dirty;
      }, [own, target, breakpoint, properties]);
    },
    resetStyles(properties) {
      run(() => {
        const items = selection();
        if (!items.length) return undefined;
        const breakpoint = workspace.session.getSnapshot().breakpoint;
        const commands: CatalogCommand[] = [];
        for (const { target } of items) {
          const reset = catalogResetStyleWrites(
            workspace.readModel.ownFields(target),
            breakpoint,
            properties,
            workspace.componentPageBaseline(target),
          );
          if (reset && Object.keys(reset.writes).length)
            commands.push(
              setFields({
                targets: [target],
                ...(breakpoint === "desktop" ? {} : { breakpoint }),
                ...reset.writes,
              } as Parameters<typeof setFields>[0]),
            );
          // ADR-299 — the reset of a section's axes takes the runs' values of those axes too (a
          // text whose runs then carry nothing is a plain string again).
          const children = ownChildrenValue(
            workspace.readModel.ownFields(target),
          );
          const axes = textRunAxesOf(children).filter((key) =>
            properties.includes(key),
          );
          if (axes.length && isRichText(children))
            commands.push(
              setFields({
                targets: [target],
                props: {
                  children: {
                    kind: "set",
                    value: clearTextRunMarks(
                      children,
                      0,
                      richTextPlain(children).length,
                      axes.filter(isTextRunMarkKey),
                    ),
                  },
                },
              }),
            );
        }
        if (!commands.length) return undefined;
        return ((reader) => ({
          label: "Reset style",
          ops: commands.flatMap((command) => command(reader).ops),
        })) satisfies CatalogCommand;
      });
    },
    useResponsiveOverrides() {
      const id = useCatalogSession((state) => state.selection[0]?.identity);
      const breakpoint = useCatalogSession((state) => state.breakpoint);
      const { own, target } = useOwnFieldsOf(workspace, id ?? null);
      return useMemo(() => {
        const summary =
          own && target
            ? catalogResponsiveSummary(
                own,
                breakpoint,
                { fontSize: fontSizeOf(workspace, id) },
                inheritedDisplayOf(workspace, target),
              )
            : {
                activeOverrideValues: {},
                totalOverrideCount: 0,
                shown: { desktop: true, tablet: true, mobile: true },
              };
        const activeOverriddenProps = Object.keys(
          summary.activeOverrideValues,
        ).sort();
        return {
          activeBreakpoint: breakpoint,
          isBase: breakpoint === "desktop",
          activeOverriddenProps,
          activeOverrideCount: activeOverriddenProps.length,
          ...summary,
        };
      }, [own, target, breakpoint, id]);
    },
    setResponsiveOverride(property, enabled, seedDefaults) {
      run(() => {
        const breakpoint = workspace.session.getSnapshot().breakpoint;
        const items = selection();
        if (breakpoint === "desktop" || !items.length) return undefined;
        const longhands = SHORTHAND_TO_LONGHAND[property] ?? [property];
        const commands = items.map(({ target, identity }) => {
          const context = { fontSize: fontSizeOf(workspace, identity) };
          const css = enabled
            ? catalogOverrideSeed(
                workspace.readModel.ownFields(target),
                breakpoint,
                longhands,
                (key) =>
                  seedDefaults?.[key] ??
                  (key !== property ? seedDefaults?.[property] : undefined) ??
                  resolveEligibleSeedDefault(key),
                context,
              )
            : Object.fromEntries(longhands.map((key) => [key, ""]));
          return setFields({
            targets: [target],
            breakpoint,
            ...catalogStyleWritesOf(css, context),
          } as Parameters<typeof setFields>[0]);
        });
        return ((reader) => ({
          label: enabled ? "Add override" : "Remove override",
          ops: commands.flatMap((command) => command(reader).ops),
        })) satisfies CatalogCommand;
      });
    },
    setResponsiveVisibility(breakpoint, visible) {
      run(() => {
        const items = selection();
        if (!items.length) return undefined;
        const commands = items.map(({ target }) =>
          setWholeField({
            targets: [target],
            field: "visibility",
            value: catalogVisibilityEdit(
              workspace.readModel.ownFields(target),
              inheritedDisplayOf(workspace, target),
              breakpoint,
              visible,
            ),
          }),
        );
        return ((reader) => ({
          label: visible ? "Show" : "Hide",
          ops: commands.flatMap((command) => command(reader).ops),
        })) satisfies CatalogCommand;
      });
    },
    useSelectedElement() {
      const id = useCatalogSession((state) => state.selection[0]?.identity);
      const context = host.useElementStyleContext(id ?? null);
      return useMemo(
        () =>
          id
            ? {
                id,
                type: context.type ?? "",
                properties: { ...context.props },
                style: context.style as SelectedElement["style"],
              }
            : null,
        [id, context],
      );
    },
    elementlessOf: (id) => {
      const record = id ? workspace.root.domInputs.get(id) : undefined;
      return !!record && catalogElementlessType(workspace.root.typeOf(record));
    },
    subpartStyleOwnerOf: (id) =>
      catalogSubpartOwnerType(
        workspace.runtime.graph,
        workspace.root.domInputs,
        id,
        "style",
      ),
    pagePosition: {
      usePosition: (selectedId) => {
        const key = useSyncExternalStore(
          (notify) => {
            const offSteps = workspace.runtime.subscribeSteps(() => notify());
            const offSession = workspace.session.subscribe(notify);
            return () => {
              offSteps();
              offSession();
            };
          },
          () => catalogPagePositionKey(workspace, selectedId),
        );
        return useMemo(
          () => (key ? (JSON.parse(key) as CatalogPagePosition) : null),
          [key],
        );
      },
      commit: (pageId, point) => {
        runBuiltCatalogCommand(workspace, () =>
          catalogPageDropCommand(
            workspace.root,
            pageId as EntryId<"page">,
            point,
          ),
        );
      },
    },
    documentColors: {
      subscribe: (listener) =>
        workspace.runtime.subscribeSteps(() => listener()),
      revision: () => workspace.runtime.graph.revision,
      read: () => catalogDocumentColorSources(workspace.runtime.graph),
    },
  };
  return host;
}

interface CatalogPagePosition {
  pageId: string;
  x: number;
  y: number;
  editable: boolean;
}

/**
 * The selected page body's frame position on the page canvas (rounded; `""` = not a page body).
 * Home is the flow origin and does not move (the old row's rule).
 */
function catalogPagePositionKey(
  workspace: CatalogWorkspace,
  selectedId: string | null,
): string {
  if (!selectedId) return "";
  if (workspace.root.domInputs.get(selectedId)?.parentId !== "catalog:root")
    return "";
  const pageId = workspace.pageOfRecord(selectedId);
  const rect = pageId && workspace.root.pageFrameRects().get(pageId);
  if (!pageId || !rect) return "";
  const graph = workspace.runtime.graph;
  const project = graph.getEntry(graph.projectId);
  const position: CatalogPagePosition = {
    pageId,
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    editable: project?.kind === "project" && project.pageIds[0] !== pageId,
  };
  return JSON.stringify(position);
}
