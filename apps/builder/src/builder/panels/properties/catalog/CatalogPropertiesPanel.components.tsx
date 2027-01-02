const CatalogTableFilterSettings = chunkLazy(() =>
  import("./CatalogFilterSection").then((module) => ({
    default: module.CatalogTableFilterSettings,
  })),
);
const CatalogListFilterSection = chunkLazy(() =>
  import("./CatalogFilterSection").then((module) => ({
    default: module.CatalogListFilterSection,
  })),
);
/** ADR-320 — a filter bar's lists and fields (lazy: a bar's panel only). */
const CatalogFilterBarSection = chunkLazy(
  () => import("./CatalogFilterBarSection"),
);
import { CALENDAR_TYPES } from "../../../../../../../packages/shared/src/catalog/runtime/presence";
import { pinFunnelOrientation } from "@composition/rendering";
import { Settings2 } from "lucide-react";

import {
  memo,
  type ReactNode,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";
import { chunkLazy } from "../../../../../../../packages/shared/src/chunk/chunkLazy";
import { PartBoundary } from "../../../components/feedback/PartBoundary";

import type {
  EditTarget,
  NodeId,
} from "../../../../../../../packages/shared/src/catalog/document/types";

import { catalogCalendarPicker } from "../../../../../../../packages/shared/src/catalog/runtime/delegatedDom";

import {
  CATALOG_OWNER_DECIDED_TYPES,
  catalogOwnerDecidedProps,
} from "../../../../../../../packages/shared/src/catalog/runtime/ownerDecidedProps";

import { useI18n } from "../../../../i18n";

import {
  catalogPropertiesPatchCommand,
  catalogTargetDefinitionId,
} from "../../../catalogRuntime/editContract";

import { ORIGIN_VIEW_NODE } from "../../../catalogRuntime/originView";

import { catalogSettingsPage } from "../../../catalogRuntime/pageSettings";

import {
  catalogGroupKeysFields,
  catalogGroupKeysWriteCommand,
  catalogItemKeyRenameCommands,
  catalogPickerSelectionCommands,
} from "../../../catalogRuntime/singleSelection";

import { composeCommands } from "../../../../../../../packages/shared/src/catalog/commands";
import { catalogIsBody } from "../../../catalogRuntime/componentActions";

import {
  useCatalogEditContract,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";

import { catalogColumnKeyRenameCommands } from "../../../catalogRuntime/rowTemplate";
import { catalogChartSortCommands } from "../../../catalogRuntime/viewAuthoring";

import { targetKey } from "../../../catalogRuntime/session";

import { EmptyState } from "../../../components/feedback/EmptyState";
import { Section } from "../../../components/panel/Section";

import { useCatalogCommandRunner } from "../../../catalogRuntime/commandRunner";

import { FieldValueSourceContext } from "../generic/fieldValueSource";

import { GenericFieldRenderer } from "../generic/GenericFieldRenderer";
import {
  GlyphSizeContext,
  type GlyphSizeSource,
} from "../generic/glyphSizeAction";
import {
  CATALOG_GLYPH_TYPES,
  catalogGlyphSizeCommand,
  catalogGlyphSizeIsCustom,
  catalogGlyphStepClearCommand,
  catalogIsGlyphRecord,
} from "../../../catalogRuntime/glyphSize";
import { catalogGlyphSize } from "../../../catalogRuntime/boxModel";

import { ItemsSourceContext } from "../generic/itemsSource";

import {
  ChartFieldExtras,
  type ChartPropertyExtras,
} from "../useChartPropertyExtras";
import {
  CatalogChartAuthoringNotices,
  CatalogPictureNotice,
  CatalogSideNavBreakpointNotice,
  CatalogTableSearchNotice,
} from "./CatalogAuthoringNotices";

import { CatalogAccessibilitySection } from "./CatalogAccessibilitySection";

import { CatalogCalendarHeaderField } from "./CatalogCalendarHeaderField";
import { CatalogFieldPrefixField } from "./CatalogFieldPrefixField";
import { CatalogContextualHelpField } from "./CatalogContextualHelpField";
import { CATALOG_CONTEXTUAL_HELP_FIELDS } from "../../../../../../../packages/shared/src/domain/componentTraits";
import { CATALOG_PREFIX_FIELDS } from "../../../../../../../packages/shared/src/catalog/runtime/fieldPrefix";

import { CatalogComponentSection } from "./CatalogComponentSection";
import { CatalogComponentPropertiesSection } from "./CatalogComponentPropertiesSection";
import { catalogHasProjectComponents } from "../../../catalogRuntime/componentProperties";

import { CATALOG_FIELD_VALUE_SOURCE } from "./catalogFieldValueSource";

import { CatalogItemInsertSection } from "./CatalogItemInsertSection";
import { CatalogItemInsertSnapshotProvider } from "./catalogItemInsertSnapshot";
import { CatalogSelectedTargetProvider } from "./catalogSelectedTarget";
import { CatalogCollectionExtras } from "./catalogCollectionExtras";

import { CatalogItemRolesSection } from "./CatalogItemRolesSection";

import { CATALOG_ITEMS_SOURCE } from "./catalogItemsSource";

import { CatalogLayoutBodySection } from "./CatalogLayoutBodySection";

import { CatalogPageSection } from "./CatalogPageSection";

import { CatalogPropertyClipboardActions } from "./CatalogPropertyClipboardActions";

import { catalogSubpartOwnerType } from "../../../catalogRuntime/subpart";

import {
  CatalogCardFieldsSection,
  CatalogItemOriginNotice,
} from "./CatalogRowTemplateSections";

import { CatalogShowWhenSection } from "./CatalogShowWhenSection";

import {
  CatalogSlotItemInsertProvider,
  CatalogSlotSection,
} from "./CatalogSlotSection";

import { CatalogStateSection } from "./CatalogStateSection";
import { CatalogPropFollowSection } from "./CatalogPropFollowSection";

import { CatalogPropertiesSelection } from "./CatalogPropertiesPanel.runtime";
import { catalogShowWhenApplies } from "./showWhenAncestors";

/** The Property tab's header actions — copy / paste (⌘⌥C / ⌘⌥V registered while mounted). */
export function CatalogPropertiesHeaderActions({
  selection: { first, contract, targets, subpartOwner },
}: {
  selection: CatalogPropertiesSelection;
}) {
  if (!first || !contract.type || subpartOwner) return null;
  return (
    <CatalogPropertyClipboardActions contract={contract} targets={targets} />
  );
}

/** The Property tab's body (inside the tab's `.panel-contents`). */
export function CatalogPropertiesBody({
  selection: { first, contract, targets, subpartOwner, graph, workspace, root },
}: {
  selection: CatalogPropertiesSelection;
}) {
  const { t } = useI18n();
  if (!first || !contract.type)
    return (
      <EmptyState
        icon={<Settings2 />}
        message={t("propertiesPanel.selectElement")}
      />
    );
  if (subpartOwner) {
    const styleOwner = root
      ? catalogSubpartOwnerType(graph, root.domInputs, first.identity, "style")
      : subpartOwner;
    const notice = (
      <EmptyState
        icon={<Settings2 />}
        message={t("propertiesPanel.delegatedSubpartMessage")}
        description={t(
          styleOwner
            ? "propertiesPanel.delegatedSubpartDescription"
            : "propertiesPanel.boundTextPartDescription",
          {
            type: contract.type,
            parent: subpartOwner,
          },
        )}
      />
    );
    // S2 체크리스트 §9.3 (S2 `renderValue`): a Select's SelectValue — its text is the Select's, its
    // nodes are the value's shape (the slot's insert list; a node repeats per item through its
    // 「Use as row template」).
    if (contract.type === "SelectValue")
      return (
        <>
          {notice}
          <Section id="value-shape" title="Value shape">
            <CatalogSlotSection
              key={`slot:${targetKey(first.target)}`}
              target={first.target}
              type={contract.type}
              identity={first.identity}
            />
          </Section>
        </>
      );
    return notice;
  }
  const settingsPage =
    first.target.kind === "node"
      ? catalogSettingsPage(graph, first.target.id)
      : undefined;
  // A node of the Components page (a built-in origin's sample, a state variant, a frame).
  const originSample =
    first.target.kind === "node" &&
    first.target.id.startsWith(ORIGIN_VIEW_NODE);
  return (
    <CatalogSelectedTargetProvider
      identity={first.identity}
      target={first.target}
    >
      <FieldValueSourceContext.Provider value={CATALOG_FIELD_VALUE_SOURCE}>
        <ItemsSourceContext.Provider value={CATALOG_ITEMS_SOURCE}>
          {/* 사용자 결정 2026-11-12 「Property 탭 섹션 병합」: Component → (page · body layout) →
            Content → Value → Collection → Series → Behavior → Locale (`CatalogFields`) → State. The
            old fixed sections stand inside those as groups. */}
          {!(
            first.target.kind === "node" &&
            catalogIsBody(graph, first.target.id)
          ) && (
            <CatalogComponentSection
              key={`component:${targetKey(first.target)}`}
              target={first.target}
            >
              {/* ADR-261 Decision 4: a user component's properties, on a node of its origin (only a
                project that has components mounts it — no graph walk per selection otherwise). */}
              {first.target.kind === "node" &&
                !originSample &&
                catalogHasProjectComponents(graph) && (
                  <CatalogComponentPropertiesSection
                    key={`properties:${first.target.id}`}
                    nodeId={first.target.id}
                    identity={first.identity}
                  />
                )}
            </CatalogComponentSection>
          )}
          {settingsPage && (
            <CatalogPageSection
              key={`page:${settingsPage}`}
              pageId={settingsPage}
            />
          )}
          {first.target.kind === "node" && (
            <CatalogLayoutBodySection
              key={`layout-body:${first.target.id}`}
              nodeId={first.target.id}
            />
          )}
          {/* Keyed by the type, not the element: selecting another element of the same type keeps
            the fields mounted and gives them the new element's values (the fields follow the
            selection — PropertyInput resets on a new selection and commits a blur only on the
            selection it was focused on). Keyed by the element, every selection mounted the whole
            body again (CANVAS_PERF_SCALING_2026-11 C1: ~420 of 645 fibers per Button → Button). */}
          <CatalogFields
            key={`fields:${first.target.kind}:${contract.type}`}
            elementId={first.identity}
            targets={targets}
            root={root}
          />
          {first.target.kind === "node" && !originSample && (
            <CatalogStateSection
              key={`state:${first.target.id}`}
              nodeId={first.target.id}
              type={contract.type}
            >
              <CatalogPropFollowSection
                key={`follow:${first.target.id}`}
                nodeId={first.target.id}
                workspace={workspace}
              />
            </CatalogStateSection>
          )}
        </ItemsSourceContext.Provider>
      </FieldValueSourceContext.Provider>
    </CatalogSelectedTargetProvider>
  );
}

const CatalogFields = memo(function CatalogFields({
  elementId,
  targets,
  root,
}: {
  elementId: string;
  targets: readonly EditTarget[];
  /** The panel's shared root (no getter of its own per step — ADR-246 count). */
  root: ReturnType<typeof useCatalogWorkspace>["root"] | undefined;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const run = useCatalogCommandRunner();
  const contract = useCatalogEditContract(targets[0]);
  const subscribeSteps = useCallback(
    (notify: () => void) => workspace.runtime.subscribeSteps(() => notify()),
    [workspace],
  );
  // ADR-256 Phase 9: a Calendar · RangeCalendar in a DatePicker · DateRangePicker takes the
  // picker's state, bounds, paging and first day (RAC's calendar context) — edited on the picker.
  // (Read only for a calendar selection — the root is not touched for the other types.)
  const isCalendar = CALENDAR_TYPES.has(contract.type ?? "");
  const calendarPicker = useSyncExternalStore(subscribeSteps, () => {
    if (!isCalendar || !root) return "";
    const record = root.domInputs.get(elementId);
    if (!record) return "";
    const picker = catalogCalendarPicker(root, record);
    return picker ? root.typeOf(picker) : "";
  });
  // 2026-10-14: the props this node's owner decides where it sits (a grouped toggle's size and
  // emphasis, a field's button's size, a picker's list selection …) — not offered here.
  // (Read only for a type an owner can decide — the root is not touched for the others.)
  const mayBeOwnerDecided = CATALOG_OWNER_DECIDED_TYPES.has(
    contract.type ?? "",
  );
  const ownerDecidedKey = useSyncExternalStore(subscribeSteps, () => {
    if (!mayBeOwnerDecided || !root) return "";
    const record = root.domInputs.get(elementId);
    const decided = record ? catalogOwnerDecidedProps(root, record) : undefined;
    return decided ? `${decided.owner}:${[...decided.keys].join(",")}` : "";
  });
  const ownerDecided = useMemo(() => {
    if (!ownerDecidedKey) return undefined;
    const [owner, keys] = ownerDecidedKey.split(":");
    return { owner: owner!, keys: new Set(keys!.split(",")) };
  }, [ownerDecidedKey]);
  // ADR-308 Decision 5 — a group's selection · expansion field: its items (key · text) as the
  // choices (a bound list's every row), a dropdown for one key and a check list for
  // several (사용자 결정 3), showing the keys it holds (its RAC default while it stores none).
  const groupFieldsKey = useSyncExternalStore(subscribeSteps, () =>
    targets.length === 1
      ? JSON.stringify(
          catalogGroupKeysFields(workspace.root, elementId, (id, prop) => {
            const target = workspace.itemOfRecord(id)?.target;
            return target && workspace.readModel.propSource(target, prop).value;
          }),
        )
      : "[]",
  );
  const groupFields = useMemo(
    () =>
      JSON.parse(groupFieldsKey) as ReturnType<typeof catalogGroupKeysFields>,
    [groupFieldsKey],
  );
  const semanticFields = useMemo(() => {
    const fields = contract.fields
      .filter(
        (field) =>
          field.origin === "semantic" && !ownerDecided?.keys.has(field.key),
      )
      .map((field) => {
        // "Line handle" is displayed as "Line" (선), so it fits beside Orientation.
        if (
          contract.type === "ResizablePanelGroup" &&
          field.key === "handleVariant"
        )
          return {
            ...field,
            editorHint: { type: "seg", span: "half" } as const,
          };
        const group = groupFields.find((item) => item.key === field.key);
        if (!group) return field;
        // (`disabledKeys` — its items as the check list's rows, the authored keys shown.)
        if (group.choicesOnly)
          return {
            ...field,
            kind: "selection-keys" as const,
            options: [...group.options],
          };
        return {
          ...field,
          // (One key or several — the group's mode decides the label too.)
          ...(group.key === "defaultSelectedKeys"
            ? { label: group.many ? "Selected items" : "Selected item" }
            : {}),
          kind: group.many ? ("selection-keys" as const) : ("enum" as const),
          options: [
            ...(group.clearable ? [{ value: "", label: t("chart.none") }] : []),
            ...group.options,
          ],
          // (The items' own texts — a Tab named 「Data」 is not the word the app translates.)
          optionsFromData: true,
          // (The keys the group reads, in its mode's shape — a stored list in single mode, one key in
          //  multiple: what the Canvas · Preview show, not the raw prop.)
          baseValue: group.value,
          valueFromBase: true,
          currentValue: group.value,
        };
      });
    // (ADR-276: a Button · ToggleButton origin's words · glyph are its `label` · `icon` props —
    // its reusable schema, no child fields of its own.)
    return fields;
  }, [contract, ownerDecided, groupFields, t]);
  const bindingKeys = useMemo(
    () =>
      new Set(
        contract.fields
          .filter((field) => field.kind === "binding")
          .map((field) => field.key),
      ),
    [contract],
  );
  const handlePatch = useCallback(
    (patch: Record<string, unknown>, reset?: ReadonlySet<string>) => {
      const first = targets[0];
      if (!first) return;
      if (
        targets.length === 1 &&
        Object.keys(patch).length === 1 &&
        "isSelected" in patch
      ) {
        const selection = catalogPickerSelectionCommands(
          workspace,
          elementId,
          patch.isSelected,
        );
        if (selection.length) {
          run(() =>
            composeCommands(
              workspace.runtime.graph,
              "Edit option selection",
              selection,
            ),
          );
          return;
        }
      }
      // ADR-308 — a group field writes the group's prop (its controlled twin dropped).
      // (「기본값으로」 removes the group's own value — the group row's write would put one back.)
      const groupKey =
        !reset && targets.length === 1 && Object.keys(patch).length === 1
          ? groupFields.find((field) => field.key in patch)?.key
          : undefined;
      if (groupKey) {
        const command = catalogGroupKeysWriteCommand(
          workspace,
          elementId,
          groupKey,
          patch[groupKey],
        );
        if (command) run(command);
        return;
      }
      const written = patch;
      const patchCommand = (
        to: typeof targets,
        values: Record<string, unknown>,
        lead: (typeof targets)[number],
      ) =>
        catalogPropertiesPatchCommand(
          workspace.runtime.graph,
          to,
          values,
          (changed) => workspace.readModel.propSource(lead, changed).value,
          bindingKeys,
          workspace.newId,
          (target, changed) =>
            workspace.readModel.propSource(target, changed).value,
          reset,
        );
      // A funnel's Shape write keeps the direction each chart is drawn in (`pinFunnelOrientation`) —
      // read per target: a multi-selection would otherwise give every chart the first one's direction.
      const pinned =
        contract.type === "Chart" && "shape" in written
          ? targets.map((target) =>
              pinFunnelOrientation(
                written,
                (key) => workspace.readModel.propSource(target, key).value,
              ),
            )
          : undefined;
      const perTarget = pinned?.some((values) => "funnelOrientation" in values);
      const commands = !Object.keys(written).length
        ? []
        : perTarget
          ? targets.map((target, i) =>
              patchCommand([target], pinned![i]!, target),
            )
          : [patchCommand(targets, written, first)];
      // ADR-308 Decision 7 — an item's key edit moves the keys that name it (its group's selection ·
      // expansion, a Tab's TabPanel) in the same step. (ADR-310 Phase 1: a group Radio's ·
      // Checkbox's key is its `value`.)
      const keyProp =
        contract.type === "Radio" || contract.type === "Checkbox"
          ? "value"
          : "id";
      const keep = [
        ...(targets.length === 1 && keyProp in patch
          ? catalogItemKeyRenameCommands(workspace, elementId, patch[keyProp])
          : []),
        // (ADR-310 Phase 4: a bound Table's Row template cell follows its Column's key.)
        ...(targets.length === 1 && contract.type === "Column" && "key" in patch
          ? catalogColumnKeyRenameCommands(workspace, elementId, patch.key)
          : []),
        // (ADR-352 G7: the lists a Chart's range filters read it as the Chart is drawn now.)
        ...(contract.type === "Chart" && "sort" in patch
          ? targets.flatMap((target) =>
              target.kind === "node"
                ? catalogChartSortCommands(
                    workspace.runtime.graph,
                    target.id,
                    patch.sort,
                  )
                : [],
            )
          : []),
      ];
      // A glyph's Size step is drawn only without an authored font size or box (`glyphSize.ts`).
      const glyphStep =
        "size" in written && CATALOG_GLYPH_TYPES.has(contract.type ?? "")
          ? [
              catalogGlyphStepClearCommand({
                targets,
                breakpoint: workspace.session.getSnapshot().breakpoint,
              }),
            ]
          : [];
      const all = [
        ...commands.filter((c): c is NonNullable<typeof c> => c !== undefined),
        ...keep,
        ...glyphStep,
      ];
      if (!all.length) return;
      run(
        all.length > 1
          ? () =>
              composeCommands(workspace.runtime.graph, "Edit properties", all)
          : all[0]!,
      );
    },
    [
      bindingKeys,
      contract.type,
      elementId,
      groupFields,
      run,
      targets,
      workspace,
    ],
  );
  const handleSemanticUpdate = useCallback(
    (key: string, value: unknown) => handlePatch({ [key]: value }),
    [handlePatch],
  );
  const handleSemanticReset = useCallback(
    (key: string, baseValue: unknown) =>
      handlePatch({ [key]: baseValue }, new Set([key])),
    [handlePatch],
  );
  // Style fields are the Styles panel's (4e-4d); the Properties view shows semantic ones only.
  const handleStyleUpdate = useCallback(() => {}, []);
  const isRefInstance = useMemo(() => {
    const first = targets[0];
    if (!first) return false;
    try {
      return catalogTargetDefinitionId(
        workspace.runtime.graph,
        first,
      ).startsWith("lib:definition:origin-");
    } catch {
      return false;
    }
  }, [targets, workspace]);
  // ADR-284 Phase 3: a bound list's 「검색 · 필터」 · a filter control's 「목록 거르기」 (one node).
  const filterNode =
    targets.length === 1 && targets[0]!.kind === "node"
      ? targets[0]!.id
      : undefined;
  // A glyph's one size (`glyphSize.ts`) — re-read per step and root (the breakpoint's layer).
  const isGlyph = CATALOG_GLYPH_TYPES.has(contract.type ?? "");
  const subscribeLayout = useCallback(
    (notify: () => void) => {
      const offSteps = workspace.runtime.subscribeSteps(() => notify());
      const offRoot = workspace.subscribeRoot(notify);
      return () => {
        offSteps();
        offRoot();
      };
    },
    [workspace],
  );
  const glyphKey = useSyncExternalStore(subscribeLayout, () => {
    if (!isGlyph) return "";
    const record = workspace.root.domInputs.get(elementId);
    if (!record || !catalogIsGlyphRecord(record)) return "";
    return `${catalogGlyphSize(record) ?? ""}|${catalogGlyphSizeIsCustom(record)}`;
  });
  const glyphSize = useMemo<GlyphSizeSource | null>(() => {
    if (!glyphKey) return null;
    const [px, custom] = glyphKey.split("|");
    return {
      value: px ? Number(px) : undefined,
      custom: custom === "true",
      commit: (next) =>
        run(
          catalogGlyphSizeCommand({
            targets,
            breakpoint: workspace.session.getSnapshot().breakpoint,
            px: next,
          }),
        ),
    };
  }, [glyphKey, run, targets, workspace]);
  const isBound = useSyncExternalStore(subscribeSteps, () => {
    const node = filterNode
      ? workspace.runtime.graph.getEntry(filterNode)
      : undefined;
    return node?.kind === "node" && !!node.binding;
  });
  // (No 「edited on the <owner>」 notice — 사용자 2026-11-28 「content section 에 item-origin-notice 는
  //  불필요」: the owner-decided fields are already not shown here.)
  const contentExtras = isCalendar ? (
    <>
      {calendarPicker ? (
        <p
          className="item-origin-notice"
          data-calendar-picker-notice={calendarPicker}
        >
          {t("propertiesPanel.calendarPickerNotice", {
            picker: calendarPicker,
          })}
        </p>
      ) : null}
      <CatalogCalendarHeaderField elementId={elementId} />
    </>
  ) : CATALOG_CONTEXTUAL_HELP_FIELDS.has(contract.type ?? "") ? (
    <>
      <CatalogContextualHelpField elementId={elementId} />
      {CATALOG_PREFIX_FIELDS.has(contract.type ?? "") ? (
        <CatalogFieldPrefixField elementId={elementId} />
      ) : null}
    </>
  ) : // (One element's: a file for several would replace the pictures the others show.)
  (contract.type === "Image" || contract.type === "Avatar") &&
    targets.length === 1 &&
    targets[0] ? (
    <CatalogPictureNotice
      key={`picture:${elementId}`}
      identity={elementId}
      target={targets[0]}
      onChange={(src) => handleSemanticUpdate("src", src)}
    />
  ) : undefined;
  const target = targets[0];
  // The Components page: only a sample's root props and styles are its origin's project defaults
  // (user decision: root only) — no node attributes, state or slot.
  const originSample =
    target?.kind === "node" && target.id.startsWith(ORIGIN_VIEW_NODE);
  const isChart = contract.type === "Chart";
  // 사용자 결정 2026-11-12: the old fixed sections' controls, by the section they stand in.
  const fixedSections: Partial<Record<string, ReactNode>> = target
    ? {
        // Content's end — the slot's picker (its item types built as the item 「+」 builds them).
        content: originSample ? null : (
          <CatalogSlotSection
            key={`slot:${targetKey(target)}`}
            target={target}
            type={contract.type}
            identity={elementId}
          />
        ),
        // Collection — after Data source and its mapping, before Search · filter.
        collection: (
          <>
            <CatalogItemOriginNotice
              key={`origin:${targetKey(target)}`}
              target={target}
            />
            {/* ADR-327 Phase 6 — a Chart's key Column · rows notices (the Key field's section). */}
            {isChart ? (
              <CatalogChartAuthoringNotices
                key={`chart-notices:${elementId}`}
                identity={elementId}
              />
            ) : null}
            <CatalogCardFieldsSection
              key={`cards:${elementId}`}
              identity={elementId}
            />
            <CatalogItemRolesSection
              key={`roles:${elementId}`}
              identity={elementId}
            />
            <CatalogItemInsertSection
              key={`items:${elementId}`}
              identity={elementId}
            />
          </>
        ),
        // ADR-327 Phase 6 — a scoped Table's search that stays its own (the 「Search text」 field's).
        state:
          contract.type === "Table" ? (
            <CatalogTableSearchNotice
              key={`search:${elementId}`}
              identity={elementId}
            />
          ) : contract.type === "SideNavPanel" ? (
            <CatalogSideNavBreakpointNotice
              key={`sidenav:${elementId}`}
              identity={elementId}
            />
          ) : null,
        // Behavior's end (the accessibility group's place).
        accessibility: originSample ? null : (
          <>
            {/* ADR-256 Decision 7: only a node under a part that gives state keys (or with a
                condition) mounts it (no hook cost per selection). */}
            {target.kind === "node" &&
              root &&
              catalogShowWhenApplies(root, elementId) && (
                <CatalogShowWhenSection
                  key={`show-when:${elementId}`}
                  identity={elementId}
                  workspace={workspace}
                  root={root}
                />
              )}
            <CatalogAccessibilitySection
              key={`accessibility:${targetKey(target)}`}
              target={target}
              identity={elementId}
            />
          </>
        ),
      }
    : {};
  // 「내용 추가」 + 메뉴 — Data 구획 머리줄 오른쪽 (사용자 결정 2026-12-12; 종류가 하나뿐이면 본문 행).
  const insertHeader = target ? (
    <CatalogItemInsertSection
      key={`items-head:${elementId}`}
      identity={elementId}
      inHeader
    />
  ) : null;
  const renderFields = (extras: ChartPropertyExtras) => {
    const sectionHeaders = insertHeader
      ? {
          ...extras.sectionHeaders,
          collection: {
            ...extras.sectionHeaders?.collection,
            actions: (
              <>
                {insertHeader}
                {extras.sectionHeaders?.collection?.actions}
              </>
            ),
          },
        }
      : extras.sectionHeaders;
    return (
      <CatalogCollectionExtras
        identity={elementId}
        target={target}
        type={contract.type}
        hasNotices={isChart}
      >
        {({ hasExtras, isFilterBar, hasSlotControls }) => (
          <GenericFieldRenderer
            fields={extras.fields}
            onSemanticUpdate={handleSemanticUpdate}
            onSemanticReset={handleSemanticReset}
            onStyleUpdate={handleStyleUpdate}
            elementId={elementId}
            contentExtras={extras.contentExtras}
            sectionLeads={extras.sectionLeads}
            sectionSet={extras.sectionSet}
            sectionInserts={extras.sectionInserts}
            rowActions={extras.rowActions}
            customEditors={extras.customEditors}
            onPreview={extras.onPreview}
            sectionHeaders={sectionHeaders}
            sectionExtras={withFilterSections(
              withFixedSections(extras.sectionExtras, {
                ...fixedSections,
                content: hasSlotControls ? fixedSections.content : undefined,
                collection: hasExtras ? fixedSections.collection : undefined,
              }),
              filterNode,
              isBound,
              contract.type,
              isFilterBar,
            )}
          />
        )}
      </CatalogCollectionExtras>
    );
  };
  const renderer = isChart ? (
    <ChartFieldExtras
      elementId={elementId}
      contractFields={contract.fields}
      semanticFields={semanticFields}
      contentExtras={contentExtras}
      onPatch={handlePatch}
      isRefInstance={isRefInstance}
    >
      {renderFields}
    </ChartFieldExtras>
  ) : (
    renderFields({ fields: semanticFields, contentExtras })
  );
  const fields = originSample ? (
    <CatalogItemInsertSnapshotProvider identity={elementId}>
      {renderer}
    </CatalogItemInsertSnapshotProvider>
  ) : target ? (
    <CatalogSlotItemInsertProvider
      target={target}
      type={contract.type}
      identity={elementId}
    >
      {renderer}
    </CatalogSlotItemInsertProvider>
  ) : (
    renderer
  );
  return glyphSize ? (
    <GlyphSizeContext.Provider value={glyphSize}>
      {fields}
    </GlyphSizeContext.Provider>
  ) : (
    fields
  );
});

/**
 * ADR-284 Phase 3: a bound list's 「검색 · 필터」 at the end of its Collection section (one node
 * selected). 사용자 결정 2026-11-12: the list's is the filter's only entry — a filter control has
 * no 「Filter a list」 section (it is picked from the list's 「Add search」 as 「Existing」).
 */
function withFilterSections(
  sectionExtras: Partial<Record<string, ReactNode>> | undefined,
  nodeId: NodeId | undefined,
  isBound: boolean,
  type?: string,
  isFilterBar = true,
): Partial<Record<string, ReactNode>> | undefined {
  if (!nodeId) return sectionExtras;
  const tableSettings = (isBound || type === "Table" || type === "Column") && (
    <PartBoundary>
      <CatalogTableFilterSettings
        key={nodeId}
        nodeId={nodeId}
        bound={isBound}
      />
    </PartBoundary>
  );
  if (!isBound)
    return {
      ...sectionExtras,
      // (ADR-320 — a filter bar's lists and fields; nothing for any other node.)
      ...(isFilterBar
        ? {
            collection: (
              <>
                {sectionExtras?.collection}
                <PartBoundary key={`filterbar:${nodeId}`}>
                  <CatalogFilterBarSection barId={nodeId} />
                </PartBoundary>
              </>
            ),
          }
        : {}),
      state: (
        <>
          {sectionExtras?.state}
          {tableSettings}
        </>
      ),
    };
  return {
    ...sectionExtras,
    collection: (
      <>
        {sectionExtras?.collection}
        {/* Its add · share forms belong to the list they were opened on. */}
        <PartBoundary>
          <CatalogListFilterSection key={nodeId} listId={nodeId} />
        </PartBoundary>
      </>
    ),
    // (ADR-315 Phase 2 — why a Table's 「Multi-column sort」 sorts by one column on its endpoint.)
    state: (
      <>
        {sectionExtras?.state}
        {tableSettings}
      </>
    ),
  };
}

/** A section's own extra controls, then the fixed section's controls that stand in it. */
function withFixedSections(
  sectionExtras: Partial<Record<string, ReactNode>> | undefined,
  fixed: Partial<Record<string, ReactNode>>,
): Partial<Record<string, ReactNode>> {
  const out = { ...sectionExtras };
  for (const [section, node] of Object.entries(fixed)) {
    if (node == null) continue;
    const own = out[section];
    out[section] =
      own == null ? (
        node
      ) : (
        <>
          {own}
          {node}
        </>
      );
  }
  return out;
}
