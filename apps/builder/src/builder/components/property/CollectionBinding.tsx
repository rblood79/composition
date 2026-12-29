import { useParams } from "react-router";
/**
 * CollectionBinding Component
 *
 * Property Editor에서 요소 속성을 Data Source에 바인딩할 수 있는 UI
 *
 * Features:
 * - 컬렉션 선택
 * - 항목 ID · 아이콘 · Tree 구조 필드 매핑
 * - 단일 항목 key 설정
 *
 * @example
 * <CollectionBinding
 *   label="데이터 소스"
 *   value={currentProps.dataBinding}
 *   onChange={(binding) => updateProp('dataBinding', binding)}
 * />
 */

import { fieldOptionsOf } from "../../../../../../packages/shared/src/collections/fieldMeaning";
import { pagesSystemNodePage } from "../../../../../../packages/shared/src/catalog/document/pagesSystem";
import { catalogRouteParams } from "../../../../../../packages/shared/src/catalog/document/routeParams";
import { useI18n } from "@/i18n";
import type { DataBindingValue } from "@composition/shared";
import { resolveBoundCollection, resolveField } from "@composition/shared";
import {
  DATE_AXIS_ROLES,
  dateAxisRoleAccepts,
  dateAxisRolesOf,
  type DateAxisRole,
} from "../../../../../../packages/shared/src/collections/dateAxisRoles";
import { DatabasePlus, X } from "lucide-react";
import React, {
  memo,
  useCallback,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { chunkLazy } from "../../../../../../packages/shared/src/chunk/chunkLazy";
import { PartBoundary } from "../feedback/PartBoundary";
import { Header, ListBoxSection } from "react-aria-components/ListBox";
import { Radio, RadioGroup } from "react-aria-components/RadioGroup";
import { SelectValue } from "react-aria-components/Select";
import type { DataField } from "../../../types/builder/data.types";
import { iconProps } from "../../../utils/ui/uiConstants";
import { useDataTableEditorStore } from "../../panels/datatable/stores/dataTableEditorStore";
import { useQuickConnectHost } from "../../panels/datatable/usage/quickConnectHost";
import { useCollections } from "../../stores/data";
import {
  useCatalogStepReading,
  useOptionalCatalogWorkspace,
} from "../../catalogRuntime/react.runtime";
import type { CatalogWorkspace } from "../../catalogRuntime/workspace";
import { catalogStaticItemCount } from "../../../../../../packages/shared/src/catalog/commands";
import { cascaderTableOf } from "../../../../../../packages/shared/src/catalog/runtime/cascader";
import { relatedCollectionsOf } from "../../../../../../packages/shared/src/collections/relatedCollections";
import { catalogViewValueSources } from "../../catalogRuntime/viewValueSources";
import { catalogMissingTargets } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import {
  ActionIconButton,
  ActionTooltipTrigger,
  SwatchIconButton,
} from "../ui";
import "./CollectionBinding.css";
import { PropertyFieldset } from "./PropertyFieldset";
import { PropertySelect } from "./PropertySelect";
import { HierarchyChoice, HierarchyCycleNotice } from "./HierarchyChoice";
import { bindsHierarchy } from "../../../../../../packages/shared/src/collections/hierarchy";
import { PropertyInput } from "./PropertyInput";
import { useControlPopoverMetrics } from "./useControlPopoverMetrics";
import { PanelSelect, PanelSelectItem } from "./PanelSelect";
import {
  CATALOG_DATA_DISABLED_TYPES,
  CATALOG_SECTION_TYPES,
  COLLECTION_TYPE_TABLE,
} from "../../../../../../packages/shared/src/catalog/document/collectionItems";
import {
  CATALOG_UNAVAILABLE_DATE_TYPES,
  CATALOG_UNAVAILABLE_END_FIELD,
  CATALOG_UNAVAILABLE_FIELD,
} from "../../../../../../packages/shared/src/catalog/document/unavailableDates";

// ============================================
// Types
// ============================================

// `RefreshMode` / `DataBindingValue` 의 정본은 `@composition/shared` 의
// `collection.types.ts` 다 — 같은 wire 형상을 collection 컴포넌트 13종의
// `dataBinding` prop 이 소비하므로 패키지 하위 계층이 소유해야 한다.
// ADR-159 P4b/P4c(G4 게이트)의 read-호환 근거 주석도 그쪽에 있다.
// 종전에는 같은 shape 를 여기에도 선언해 두 벌이었고, 근거 주석은 이쪽에만
// 있어 shared 사본을 보는 쪽에서는 계약을 알 수 없었다.
export type { DataBindingValue, RefreshMode } from "@composition/shared";

interface CollectionBindingProps {
  /** 라벨 */
  label?: string;
  /** 현재 바인딩 값 */
  value?: DataBindingValue | null;
  /** 바인딩 변경 시 콜백 */
  onChange: (value: DataBindingValue | null) => void;
  /** 추가 클래스 */
  className?: string;
  /** 비활성화 */
  disabled?: boolean;
  /** The bound record — a Tree's binding offers the children role (`useTreeData.getChildren`). */
  elementId?: string;
}

// ============================================
// Component
// ============================================
// ADR-159 P4b: SOURCE_OPTIONS 4종(dataTable/api/variable/route) 소스 선택 UI 제거 —
//   데이터 소스는 dataTable(collection) 단일. 피커는 collection(테이블명) 선택만 노출.

/**
 * 바인딩이 고르는 열 역할 — 항목 key (`value`) 와 Tree 의 하위 관계. 글자 · 그림 칸은 항목 필드
 * 절이 행 template 의 `{field}` 로 연결한다 (icon 역할은 2026-10-24 삭제).
 */
type FieldMapRole =
  | "value"
  | "children"
  | "parentId"
  | "levelParent"
  | "disabled"
  | "unavailable"
  | "unavailableEnd"
  // ADR-323 — every date-axis role (`collections/dateAxisRoles.ts`) — the label table must name each.
  | DateAxisRole;
const FIELD_MAP_ROLES: readonly FieldMapRole[] = ["value"];
/**
 * ADR-323 Phase 2 — a Timeline's binding names its date-axis roles (`collections/dateAxisRoles.ts`):
 * each item's date, title and status (사용자 결정 1) are its row's fields in them.
 */
const TIMELINE_FIELD_MAP_ROLES: readonly FieldMapRole[] = [
  "value",
  ...dateAxisRolesOf("Timeline"),
];
/**
 * A Tree's binding also names its items' children (`useTreeData.getChildren`) — a Table's too
 * (its rows' child rows — ADR-315 Phase 5 증분 5d).
 */
const TREE_FIELD_MAP_ROLES: readonly FieldMapRole[] = [
  "value",
  "parentId",
  "children",
];
/**
 * ADR-322 Phase 4 (사용자 결정 5) — a Cascader level item's own table names the field pointing at
 * the item of the level above.
 */
const LEVEL_FIELD_MAP_ROLES: readonly FieldMapRole[] = ["value", "levelParent"];
/** ADR-310 ② — a section's binding names its groups' child rows (its items repeat over them). */
const SECTION_FIELD_MAP_ROLES: readonly FieldMapRole[] = ["value", "children"];
/**
 * S2 `isDateUnavailable` from data (부록 D.3 2단계, 2026-11-23): a date component's binding names
 * the dates no one may pick — each row's date (to its end date, a period).
 */
const UNAVAILABLE_FIELD_MAP_ROLES: readonly FieldMapRole[] = [
  CATALOG_UNAVAILABLE_FIELD,
  CATALOG_UNAVAILABLE_END_FIELD,
];
/** ADR-341 Decision 4 — the lists whose rows may be one field's choices. */
const CHOICE_LIST_TYPES: ReadonlySet<string> = new Set(
  // (Those that take `disabledKeys` — an inactive choice stays in the list, disabled.)
  ["Select", "ComboBox", "ListBox", "TagGroup"].filter((type) =>
    CATALOG_DATA_DISABLED_TYPES.has(type),
  ),
);
const CHOICES_NONE = "__rows__";
/** "자동" 옵션 키 — 선택 시 fieldMap 에서 그 역할을 지운다 (기존 휴리스틱). */
const FIELD_MAP_AUTO_KEY = "__auto__";
const FIELD_MAP_ROLE_LABEL: Record<
  FieldMapRole,
  | "fieldMapValue"
  | "fieldMapChildren"
  | "hierarchy"
  | "fieldMapLevelParent"
  | "fieldMapDisabled"
  | "fieldMapUnavailable"
  | "fieldMapUnavailableEnd"
  | "fieldMapEnd"
  | "fieldMapAllDay"
  | "fieldMapResource"
  | "fieldMapStart"
  | "fieldMapTitle"
  | "fieldMapStatus"
  | "fieldMapProgress"
  | "fieldMapPredecessors"
  | "fieldMapBaselineStart"
  | "fieldMapBaselineEnd"
  | "fieldMapReadOnly"
  | "fieldMapDraggable"
  | "fieldMapResizable"
  | "fieldMapRecurrence"
  | "fieldMapRecurringEventId"
  | "fieldMapOriginalStart"
> = {
  value: "fieldMapValue",
  children: "fieldMapChildren",
  parentId: "hierarchy",
  levelParent: "fieldMapLevelParent",
  disabled: "fieldMapDisabled",
  unavailable: "fieldMapUnavailable",
  unavailableEnd: "fieldMapUnavailableEnd",
  end: "fieldMapEnd",
  allDay: "fieldMapAllDay",
  resource: "fieldMapResource",
  start: "fieldMapStart",
  title: "fieldMapTitle",
  color: "fieldMapStatus",
  progress: "fieldMapProgress",
  predecessors: "fieldMapPredecessors",
  baselineStart: "fieldMapBaselineStart",
  baselineEnd: "fieldMapBaselineEnd",
  readOnly: "fieldMapReadOnly",
  draggable: "fieldMapDraggable",
  resizable: "fieldMapResizable",
  recurrence: "fieldMapRecurrence",
  recurringEventId: "fieldMapRecurringEventId",
  originalStart: "fieldMapOriginalStart",
};

/** 역할 1개 = Select 1행 — 옵션은 "자동" + schema 필드 (키 = fieldId, 표시 = key). */
function FieldMapSelect({
  role,
  fields,
  selectedFieldId,
  onChange,
  disabled,
}: {
  role: FieldMapRole;
  fields: readonly DataField[];
  selectedFieldId: string | null;
  onChange: (role: FieldMapRole, key: React.Key | null) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const { controlRef, popoverStyle } = useControlPopoverMetrics();
  const label = t(`propertiesPanel.${FIELD_MAP_ROLE_LABEL[role]}`);
  return (
    <div className="binding-row binding-fieldmap-row">
      <PanelSelect
        className="binding-fieldmap-select"
        data-role={role}
        selectRef={controlRef}
        selectedKey={selectedFieldId ?? FIELD_MAP_AUTO_KEY}
        onSelectionChange={(key) => onChange(role, key)}
        aria-label={label}
        isDisabled={disabled}
        popoverStyle={popoverStyle}
        trigger={
          <SelectValue>
            {({ selectedText }) => `${label}: ${selectedText ?? ""}`}
          </SelectValue>
        }
      >
        <PanelSelectItem
          id={FIELD_MAP_AUTO_KEY}
          label={
            role === "disabled" ||
            role === "unavailable" ||
            role === "unavailableEnd" ||
            role === "start" ||
            role === "color" ||
            role === "progress" ||
            role === "predecessors"
              ? t("propertiesPanel.fieldMapNone")
              : t("propertiesPanel.fieldMapAuto")
          }
        />
        {fields.map((field) => (
          <PanelSelectItem
            key={field.id}
            id={field.id as string}
            label={field.key}
            detail={
              field.rollup || field.limitPart
                ? `${field.type} · ${t("datatable.mark")}`
                : field.type
            }
          />
        ))}
      </PanelSelect>
    </div>
  );
}

/**
 * ADR-339 Decision 9 — on a detail page, the Item key can be picked instead of typed: 「this page's
 * item」 writes the same `{{ params.<name> }}` the field takes by hand.
 */
function PageItemKeyChoice({
  workspace,
  elementId,
  itemKey,
  onChange,
}: {
  workspace: CatalogWorkspace;
  elementId: string;
  itemKey: string | undefined;
  onChange: (key: string | undefined) => void;
}) {
  const { t } = useI18n();
  const params = useCatalogStepReading(workspace, () => {
    const position = workspace.positionOfRecord(elementId);
    if (position?.target.kind !== "node") return [];
    const graph = workspace.runtime.graph;
    const pageId = pagesSystemNodePage(graph, position.target.id);
    const page = pageId ? graph.getEntry(pageId) : undefined;
    return page?.kind === "page" ? catalogRouteParams(page.route) : [];
  });
  if (!params.length) return null;
  const keyOf = (name: string) => `{{ params.${name} }}`;
  const picked = params.find((name) => keyOf(name) === itemKey?.trim()) ?? "";
  return (
    <PropertySelect
      label={t("propertiesPanel.bindingPageItem")}
      value={picked}
      optionValueMode="literal"
      translateOptions={false}
      options={[
        { value: "", label: t("propertiesPanel.bindingPageItemTyped") },
        ...params.map((name) => ({
          value: name,
          label: t("propertiesPanel.bindingPageItemOf", { name }),
        })),
      ]}
      onChange={(name) => {
        if (name === picked) return;
        onChange(name ? keyOf(name) : undefined);
      }}
    />
  );
}

/**
 * ADR-339 — a Breadcrumbs connected to Pages before ADR-337's later fix keeps a condition that
 * leaves the `:name` pages out, so a detail page's title never shows. Said, not rewritten.
 */
function CrumbsDetailNotice({
  workspace,
  elementId,
}: {
  workspace: CatalogWorkspace;
  elementId: string;
}) {
  const { t } = useI18n();
  const leaves = useCatalogStepReading(workspace, () => {
    const target = workspace.positionOfRecord(elementId)?.target;
    if (target?.kind !== "node") return false;
    const graph = workspace.runtime.graph;
    const entry = graph.getEntry(target.id);
    const binding = entry?.kind === "node" ? entry.binding : undefined;
    const shared = binding?.viewId && graph.getEntry(binding.viewId);
    const view = shared && shared.kind === "view" ? shared : binding?.view;
    const text = JSON.stringify(view?.where ?? null);
    return (
      text.includes("data:field:f-pages-isDynamic") &&
      text.includes('"value":false')
    );
  });
  return leaves ? (
    <div className="binding-empty" role="status">
      {t("propertiesPanel.crumbsLeaveDetailPages")}
    </div>
  ) : null;
}

/**
 * ADR-310 Decision 2 (user 2026-11-15) — an unbound list holding two or more items asks, in its
 * data field, what its items become when data is chosen: its first item as the rows' template
 * (the rest removed — default) or all kept as fixed items with the data after them.
 */
function RowTemplateModeChoice({
  workspace,
  elementId,
  mode,
  onMode,
}: {
  workspace: CatalogWorkspace;
  elementId: string;
  mode: "template" | "keep";
  onMode: (mode: "template" | "keep") => void;
}) {
  const { t } = useI18n();
  const count = useCatalogStepReading(workspace, () => {
    const target = workspace.positionOfRecord(elementId)?.target;
    if (target?.kind !== "node") return 0;
    try {
      return catalogStaticItemCount(workspace.runtime.graph, target.id);
    } catch {
      return 0;
    }
  });
  if (count < 2) return null;
  const legend = t("propertiesPanel.rowTemplateItems", { count });
  return (
    <RadioGroup
      className="binding-row-template-mode"
      aria-label={legend}
      value={mode}
      onChange={(value) => onMode(value === "keep" ? "keep" : "template")}
    >
      <span className="binding-row-template-legend">{legend}</span>
      <Radio value="template" className="binding-row-template-option">
        {t("propertiesPanel.rowTemplateFirst")}
      </Radio>
      <Radio value="keep" className="binding-row-template-option">
        {t("propertiesPanel.rowTemplateKeep")}
      </Radio>
    </RadioGroup>
  );
}

/** The data source select's 「관련 항목」 entry prefix (`related|<collection id>|<field id>`). */
const RELATED_KEY = "related|";

/** ADR-310 Phase 7 — the row display choice (its own chunk: a bound list's panel only). */
const RowDisplayChoice = chunkLazy(() => import("./RowDisplayChoice"));
const TreeFieldsChoice = chunkLazy(() => import("./TreeFieldsChoice"));

/**
 * ADR-343 Decision 2 — the collection of the item around the element (the nearest bound ancestor's,
 * else the detail page's; `""` = none): the related lists the data source offers hang off it.
 */
function useOuterCollectionId(
  workspace: CatalogWorkspace | null | undefined,
  elementId: string | undefined,
): string {
  const subscribe = useCallback(
    (notify: () => void) =>
      workspace ? workspace.runtime.subscribeSteps(() => notify()) : () => {},
    [workspace],
  );
  return useSyncExternalStore(subscribe, () => {
    if (!workspace || !elementId) return "";
    const position = workspace.positionOfRecord(elementId);
    return position?.target.kind === "node"
      ? (catalogViewValueSources(workspace.runtime.graph, position.target.id)
          .outerCollectionId ?? "")
      : "";
  });
}

export const CollectionBinding = memo(function CollectionBinding({
  label,
  value,
  onChange,
  className,
  disabled,
  elementId,
}: CollectionBindingProps) {
  const { t } = useI18n();
  const workspace = useOptionalCatalogWorkspace();
  const ruleId =
    workspace && elementId
      ? workspace.root.domInputs.get(elementId)?.ruleId
      : undefined;
  // (ADR-315 Phase 5 증분 5d — a Table's rows are a tree by the same two roles: its 「Child rows」.)
  // (ADR-322 Phase 4 — a Cascader's levels are its rows' tree too; a level item with its own table
  //  names the field pointing at the level above.)
  const isTree =
    ruleId === "Tree" || ruleId === "Table" || ruleId === "Cascader";
  const isLevel = ruleId === "CascaderItem";
  // (ADR-322 Phase 4 — a bound Cascader whose rows repeat a key: those items cannot be picked; the
  //  way out is a unique field as the item key — breakdown §4.2.)
  const fieldRecord =
    workspace && elementId && ruleId === "Cascader"
      ? workspace.root.domInputs.get(elementId)
      : undefined;
  const repeatedKeys =
    workspace && fieldRecord
      ? cascaderTableOf(
          fieldRecord,
          (id) => workspace.root.domInputs.get(id),
          (node) => workspace.root.typeOf(node),
        ).duplicatePathIds.size
      : 0;
  // ADR-310 ②: a section bound to grouped rows fills its items with each group's child rows (the
  // binding's children field — the same role a Tree names).
  const isSection = !!ruleId && CATALOG_SECTION_TYPES.has(ruleId);
  // `useListData.getItem(key)` — Form 이 한 항목을 읽어 필드를 채운다. 컬렉션 컴포넌트에 두면 목록이
  // 그 한 항목만 보여 입력을 두지 않는다 (2026-10-24 사용자 「Item key 를 Form 에만」).
  const readsOneItem = ruleId === "Form";
  // (S2 `isDateUnavailable` from data — a date component's binding is its unavailable dates.)
  const namesDates = !!ruleId && CATALOG_UNAVAILABLE_DATE_TYPES.has(ruleId);
  const fieldMapRoles: readonly FieldMapRole[] = namesDates
    ? UNAVAILABLE_FIELD_MAP_ROLES
    : // (ADR-334 — the Gantt's field, stored on its Table — 사용자 결정 1.)
      ruleId === "Gantt" ||
        (ruleId === "Table" &&
          elementId &&
          workspace?.root.domInputs.get(elementId)?.props.catalogTimelineSource)
      ? [...TREE_FIELD_MAP_ROLES, ...dateAxisRolesOf("Gantt")]
      : ruleId === "EventCalendar"
        ? ["value", ...dateAxisRolesOf("EventCalendar")]
        : ruleId === "Timeline"
          ? TIMELINE_FIELD_MAP_ROLES
          : [
              ...(isTree
                ? TREE_FIELD_MAP_ROLES
                : isLevel
                  ? LEVEL_FIELD_MAP_ROLES
                  : isSection
                    ? SECTION_FIELD_MAP_ROLES
                    : FIELD_MAP_ROLES),
              // S2 `disabledKeys` by a data field (부록 D.3 2단계, 2026-11-23): a boolean field whose `true`
              // disables the row's item.
              ...(ruleId && CATALOG_DATA_DISABLED_TYPES.has(ruleId)
                ? (["disabled"] as const)
                : []),
            ];
  const [rowTemplateMode, setRowTemplateMode] = useState<"template" | "keep">(
    "template",
  );
  // Data Store에서 collection 목록 가져오기 (dataTable 단일 소스 — ADR-159 P4b)
  const collections = useCollections();
  const outerCollectionId = useOuterCollectionId(workspace, elementId);
  const related = useMemo(() => {
    const outer = collections.find((dt) => dt.id === outerCollectionId);
    return outer
      ? relatedCollectionsOf(collections, outer, (kind) =>
          t(`datatable.hierarchy.child.${kind}`),
        )
      : [];
  }, [collections, outerCollectionId, t]);

  // 직접 prop 값 사용 (fully controlled)
  const source = value?.source || "";
  const path = value?.path || "";
  // 기존 저장 문서의 api/variable/route 바인딩 — read 표시만 (신규 기록은 dataTable 고정).
  const isLegacyNonTableBinding = Boolean(source) && source !== "dataTable";

  // ADR-152 v2: 옵션 키는 collection **id** — 선택 표시는 id 우선 · name fallback
  // (v1 바인딩도 같은 옵션을 가리킨다). 저장은 `collectionId` + `name` 둘 다.
  const nameOptions = collections.map((dt) => ({
    value: dt.id,
    label: dt.name,
    description: dt.description,
  }));
  const selectedCollectionId =
    source === "dataTable"
      ? (resolveBoundCollection(value, collections)?.id ?? null)
      : null;

  // collection 선택 — 신규 기록은 source:"dataTable" 고정 (ADR-159 P4b) + collectionId (ADR-152)
  const handleNameChange = useCallback(
    (key: React.Key | null) => {
      // (ADR-343 — a 「관련 항목」 entry is `related|<collection>|<reference field>`: the collection
      //  connects with the condition 「that field = the item around the list」 in the same step.)
      const link =
        typeof key === "string" && key.startsWith(RELATED_KEY)
          ? related.find(
              (item) =>
                `${RELATED_KEY}${item.collectionId}|${item.field.id}` === key,
            )
          : undefined;
      const target = collections.find((dt) =>
        link ? dt.id === link.collectionId : dt.id === key,
      );
      if (!target) return;
      onChange({
        ...(link
          ? { related: { fieldId: link.field.id, rowFieldId: link.keyFieldId } }
          : {}),
        source: "dataTable",
        collectionId: target.id,
        name: target.name,
        // (ADR-310: the first binding's choice for the items the list holds.)
        ...(value?.collectionId ? {} : { rowTemplateMode }),
        // fieldMap 은 같은 collection 안에서만 의미 — collection 이 바뀌면 비운다.
        fieldMap:
          value?.collectionId === target.id ? value?.fieldMap : undefined,
        // legacy 비-dataTable 바인딩에서 전환 시 path/갱신 설정은 초기화 (의미 소멸).
        path: isLegacyNonTableBinding ? undefined : path || undefined,
        refreshMode: isLegacyNonTableBinding ? undefined : value?.refreshMode,
        refreshInterval: isLegacyNonTableBinding
          ? undefined
          : value?.refreshInterval,
      });
    },
    [
      collections,
      isLegacyNonTableBinding,
      path,
      value?.collectionId,
      value?.fieldMap,
      value?.refreshMode,
      value?.refreshInterval,
      onChange,
      rowTemplateMode,
      related,
    ],
  );

  // ADR-152 Phase 2 — fieldMap (value · Tree 하위 관계 한정; 글자 · 그림 칸은 ADR-159 `{field}`
  // 템플릿이 정본). 값은 **fieldId** (v2.1) — v1 key 저장값은 resolveField 가 id 로 올린다.
  // 노출 조건: 선택 collection 에 id 있는 필드가 있을 때만 (없으면 표면은 컬렉션 1행).
  const selectedCollection =
    selectedCollectionId !== null
      ? (collections.find((dt) => dt.id === selectedCollectionId) ?? null)
      : null;
  // ADR-337 Decision 5 — the rows the list leaves out because their page is gone (「대상 없음」 —
  // the lists' own reading, `catalogBoundRows`).
  // (ADR-338 Decision 4 — and the rows shown whose reference finds no row: their values are empty.)
  const missing = useMemo(
    () =>
      selectedCollection
        ? catalogMissingTargets(selectedCollection, collections)
        : {
            pages: 0,
            targets: 0,
            ambiguous: 0,
            ambiguousKeys: [],
            ambiguousRollups: 0,
            options: 0,
            excludedOptions: 0,
            refusedRollups: 0,
          },
    [selectedCollection, collections],
  );
  const fieldOptions: readonly DataField[] = (
    selectedCollection?.schema ?? []
  ).filter((field) => typeof field.id === "string" && field.id.length > 0);
  const handleFieldMapChange = useCallback(
    (role: FieldMapRole, key: React.Key | null) => {
      if (!value) return;
      const next = { ...(value.fieldMap ?? {}) };
      if (key === null || key === FIELD_MAP_AUTO_KEY) delete next[role];
      else {
        next[role] = String(key);
        if (role === "parentId") delete next.children;
        if (role === "children") delete next.parentId;
      }
      onChange({
        ...value,
        fieldMap: Object.keys(next).length > 0 ? next : undefined,
      });
    },
    [value, onChange],
  );

  // 데이터 경로 / 갱신 모드 / 갱신 간격 오소링 핸들러는 제거됨 (2026-07-24) —
  // 근거는 DataBindingValue.path / RefreshMode 주석 참조. 기존 저장값 보존은
  // handleNameChange 의 재기록이 담당한다 (컬렉션을 바꿔도 값이 유실되지 않음).

  // 바인딩 표현식 프리뷰
  const bindingExpression = value
    ? `{{${value.source}.${value.name}${value.path ? "." + value.path : ""}}}`
    : "";

  // 컬렉션 피커는 이 fieldset 의 field-level control 이므로, 팝오버를 패널 규약대로
  // control 외곽 박스(`.react-aria-Group`) 폭·좌측에 맞춘다 (PropertySelect /
  // PropertyUnitInput 과 동일 규약). anchor 는 PropertyFieldset 이 렌더하므로
  // controlRef 의 closest 자동 해석에 맡긴다.
  const { controlRef: nameControlRef, popoverStyle: namePopoverStyle } =
    useControlPopoverMetrics();

  return (
    <PropertyFieldset legend={label} className={className}>
      <div className="property-data-binding">
        {/* collection(테이블명) 선택 — 소스 선택 단계 제거, dataTable 단일 (ADR-159 P4b).
            선택된 값은 Select 자신이 표시한다 — 별도 바인딩
            표현식 preview 행은 제거했다.
            **Why**: SelectValue 가 `"컬렉션 선택..."` 문자열 하드코딩이라 선택값을
            표시하지 못했고, 그 공백을 메우려고 preview 행이 선택 상태를 중복 표기하던
            구조였다. SelectValue 를 render prop 으로 되돌리면 표준 Select 동작
            (선택값 표시 / 미선택 시 placeholder) 만으로 한 행에 담긴다.
            전체 표현식(`{{dataTable.Users}}`)은 행 title 로 보존. */}
        <div
          className="binding-row binding-name-row"
          title={bindingExpression || undefined}
        >
          {nameOptions.length > 0 ? (
            <PanelSelect
              className="binding-name-select"
              selectRef={nameControlRef}
              selectedKey={selectedCollectionId}
              onSelectionChange={handleNameChange}
              aria-label={t("propertiesPanel.bindingDataSource")}
              isDisabled={disabled}
              popoverStyle={namePopoverStyle}
              trigger={
                <SelectValue>
                  {({ isPlaceholder, selectedText }) =>
                    isPlaceholder
                      ? t("propertiesPanel.collectionPlaceholder")
                      : selectedText
                  }
                </SelectValue>
              }
            >
              {related.length > 0 ? (
                <>
                  <ListBoxSection className="react-aria-ListBoxSection">
                    <Header>{t("propertiesPanel.bindingRelatedGroup")}</Header>
                    {related.map((item) => (
                      <PanelSelectItem
                        key={`${item.collectionId}|${item.field.id}`}
                        id={`${RELATED_KEY}${item.collectionId}|${item.field.id}`}
                        label={item.name}
                        detail={`${item.collectionName}.${item.field.key}`}
                      />
                    ))}
                  </ListBoxSection>
                  <ListBoxSection className="react-aria-ListBoxSection">
                    <Header>
                      {t("propertiesPanel.bindingCollectionsGroup")}
                    </Header>
                    {nameOptions.map((option) => (
                      <PanelSelectItem
                        key={option.value}
                        id={option.value}
                        label={option.label}
                        detail={option.description}
                      />
                    ))}
                  </ListBoxSection>
                </>
              ) : (
                nameOptions.map((option) => (
                  <PanelSelectItem
                    key={option.value}
                    id={option.value}
                    label={option.label}
                    detail={option.description}
                  />
                ))
              )}
            </PanelSelect>
          ) : (
            <div className="binding-empty">
              {t("propertiesPanel.collectionEmpty")}
            </div>
          )}
        </div>

        {!selectedCollectionId && !namesDates && workspace && elementId && (
          <RowTemplateModeChoice
            workspace={workspace}
            elementId={elementId}
            mode={rowTemplateMode}
            onMode={setRowTemplateMode}
          />
        )}

        {fieldOptions.length > 0 &&
          fieldMapRoles.map((role) =>
            role === "parentId" && selectedCollection ? (
              <HierarchyChoice
                key={role}
                workspace={workspace}
                elementId={elementId}
                table={selectedCollection}
                fieldMap={value?.fieldMap}
                onChange={(id) => handleFieldMapChange("parentId", id)}
                disabled={disabled}
              />
            ) : (
              <FieldMapSelect
                key={role}
                role={role}
                fields={
                  role === "children"
                    ? fieldOptions.filter((field) => field.type === "array")
                    : role === "levelParent"
                      ? fieldOptions.filter(
                          (field) =>
                            field.type === "string" || field.type === "number",
                        )
                      : role === "disabled"
                        ? fieldOptions.filter(
                            (field) => field.type === "boolean",
                          )
                        : role === "unavailable" || role === "unavailableEnd"
                          ? fieldOptions.filter(
                              (field) =>
                                field.type === "date" ||
                                field.type === "string",
                            )
                          : // (ADR-323 — a date-axis role takes the role table's field types: 판독 F8,
                            //  a text field once filled Date.)
                            role in DATE_AXIS_ROLES
                            ? fieldOptions.filter((field) =>
                                dateAxisRoleAccepts(
                                  role as DateAxisRole,
                                  field.type,
                                  // (ADR-341 — a choice field colors by its choices.)
                                  !!fieldOptionsOf(field),
                                ),
                              )
                            : fieldOptions
                }
                selectedFieldId={
                  resolveField(fieldOptions, value?.fieldMap?.[role])?.id ??
                  null
                }
                onChange={handleFieldMapChange}
                disabled={disabled}
              />
            ),
          )}
        {selectedCollectionId &&
          workspace &&
          elementId &&
          bindsHierarchy(value?.fieldMap) && (
            <HierarchyCycleNotice workspace={workspace} elementId={elementId} />
          )}

        {ruleId === "Breadcrumbs" && workspace && elementId && (
          <CrumbsDetailNotice workspace={workspace} elementId={elementId} />
        )}
        {selectedCollectionId && missing.pages > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.pageMissingRows", { count: String(missing.pages) })}
          </div>
        )}
        {selectedCollectionId && missing.targets > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.targetMissingRows", {
              count: String(missing.targets),
            })}
          </div>
        )}
        {/* ADR-347 Decision 4 — the keys more than one target row holds: the rows' values are empty. */}
        {selectedCollectionId && missing.ambiguous > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.targetAmbiguousRows", {
              count: String(missing.ambiguous),
              keys: missing.ambiguousKeys
                .map((at) =>
                  t("datatable.targetAmbiguousKey", {
                    key: at.key,
                    rows: String(at.rows),
                  }),
                )
                .join(" · "),
            })}
          </div>
        )}
        {selectedCollectionId && missing.ambiguousRollups > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.rollupAmbiguousCells", {
              count: String(missing.ambiguousRollups),
            })}
          </div>
        )}
        {/* ADR-341 Decision 4 — a list of choices: its rows are one choice field's active choices. */}
        {selectedCollectionId &&
          !!ruleId &&
          CHOICE_LIST_TYPES.has(ruleId) &&
          fieldOptions.some((field) => fieldOptionsOf(field)) && (
            <PropertySelect
              label={t("datatable.bindingChoicesOf")}
              value={value?.options ?? CHOICES_NONE}
              options={[
                {
                  value: CHOICES_NONE,
                  label: t("datatable.bindingChoicesNone"),
                },
                ...fieldOptions
                  .filter((field) => fieldOptionsOf(field))
                  .map((field) => ({ value: field.id!, label: field.key })),
              ]}
              translateOptions={false}
              onChange={(next) => {
                if (!value) return;
                const { options: _, ...rest } = value;
                onChange(
                  next === CHOICES_NONE
                    ? rest
                    : { ...rest, key: undefined, options: String(next) },
                );
              }}
            />
          )}
        {selectedCollectionId && missing.options > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.optionMissingValues", {
              count: String(missing.options),
            })}
          </div>
        )}
        {selectedCollectionId && missing.excludedOptions > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.rollupExcludedOptions", {
              count: String(missing.excludedOptions),
            })}
          </div>
        )}
        {selectedCollectionId && missing.refusedRollups > 0 && (
          <div className="binding-empty" role="status">
            {t("datatable.rollupRefusedCells", {
              count: String(missing.refusedRollups),
            })}
          </div>
        )}
        {selectedCollectionId && repeatedKeys > 0 && (
          <div className="binding-empty">
            {t("propertiesPanel.cascaderRepeatedKey", {
              count: String(repeatedKeys),
            })}
          </div>
        )}

        {selectedCollectionId &&
          workspace &&
          elementId &&
          // (A Cascader reads every row — its levels are the rows' hierarchy: no row display.)
          ruleId !== "Cascader" &&
          COLLECTION_TYPE_TABLE.some((row) => row.owner === ruleId) && (
            <PartBoundary>
              <RowDisplayChoice workspace={workspace} elementId={elementId} />
            </PartBoundary>
          )}

        {/* ADR-342 Decision 8 — a Table whose rows name their parent may be shown by other hierarchies. */}
        {selectedCollectionId &&
          workspace &&
          elementId &&
          ruleId === "Table" &&
          bindsHierarchy(value?.fieldMap) && (
            <PartBoundary>
              <TreeFieldsChoice workspace={workspace} elementId={elementId} />
            </PartBoundary>
          )}

        {/* `useListData.getItem(key)` — 한 항목: 리터럴 key 또는 {{ params.id }} · {{ 변수 }} */}
        {selectedCollectionId && readsOneItem && workspace && elementId && (
          <PageItemKeyChoice
            workspace={workspace}
            elementId={elementId}
            itemKey={value?.key}
            onChange={(key) => value && onChange({ ...value, key })}
          />
        )}
        {selectedCollectionId && readsOneItem && (
          <PropertyInput
            label={t("propertiesPanel.bindingItemKey")}
            value={value?.key ?? ""}
            placeholder="{{ params.id }}"
            onChange={(text) => {
              if (!value) return;
              const key = text.trim();
              onChange({ ...value, key: key || undefined });
            }}
          />
        )}

        {/* 기존 문서의 비-dataTable 바인딩 안내 (read 호환 — 신규 기록은 dataTable 고정) */}
        {isLegacyNonTableBinding && (
          <div className="binding-empty">
            {t("propertiesPanel.legacyBinding", { source })}
          </div>
        )}
      </div>
    </PropertyFieldset>
  );
});

/** 새 테이블 생성 — Collection 헤더 또는 일반 데이터 바인딩의 행 액션. */
export const CollectionBindingCreateAction = memo(
  function CollectionBindingCreateAction({
    disabled,
    elementId,
    inHeader = false,
  }: {
    disabled?: boolean;
    elementId?: string;
    inHeader?: boolean;
  }) {
    const { t } = useI18n();
    const { projectId } = useParams<{ projectId: string }>();
    const openTableCreator = useDataTableEditorStore((s) => s.openTableCreator);
    const quickConnect = useQuickConnectHost();
    if (!projectId) return null;
    const label = t("propertiesPanel.bindingNewTable");
    const onPress = () => {
      const connect = elementId ? quickConnect.capture(elementId) : null;
      if (connect) openTableCreator(projectId, connect);
      else openTableCreator(projectId);
    };
    const icon = (
      <DatabasePlus
        aria-hidden="true"
        size={iconProps.size}
        strokeWidth={iconProps.strokeWidth}
      />
    );
    return inHeader ? (
      <ActionIconButton
        aria-label={label}
        tooltip={label}
        isDisabled={disabled}
        onPress={onPress}
      >
        {icon}
      </ActionIconButton>
    ) : (
      <ActionTooltipTrigger tooltip={label}>
        <SwatchIconButton
          aria-label={label}
          isDisabled={disabled}
          onPress={onPress}
        >
          {icon}
        </SwatchIconButton>
      </ActionTooltipTrigger>
    );
  },
);

/** 선택된 바인딩의 행 액션. Collection의 생성 액션은 헤더에 둔다. */
export const CollectionBindingActions = memo(function CollectionBindingActions({
  disabled,
  elementId,
  onClear,
  showCreate = true,
}: {
  disabled?: boolean;
  elementId?: string;
  /** 바인딩이 있을 때만 제공. 삭제된 collection 및 legacy 바인딩도 해제할 수 있다. */
  onClear?: () => void;
  showCreate?: boolean;
}) {
  const { t } = useI18n();
  const { projectId } = useParams<{ projectId: string }>();
  if (!onClear && (!showCreate || !projectId)) return null;
  const clearLabel = t("propertiesPanel.removeBinding");
  return (
    <div className="fieldset-actions actions-binding">
      {onClear && (
        <ActionTooltipTrigger tooltip={clearLabel}>
          <SwatchIconButton
            aria-label={clearLabel}
            isDisabled={disabled}
            onPress={onClear}
          >
            <X aria-hidden="true" {...iconProps} />
          </SwatchIconButton>
        </ActionTooltipTrigger>
      )}
      {showCreate && (
        <CollectionBindingCreateAction
          elementId={elementId}
          disabled={disabled}
        />
      )}
    </div>
  );
});

export default CollectionBinding;
