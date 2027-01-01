/**
 * ADR-312 Decision 10 · breakdown §5.2 — 원천이 바뀔 때 Chart 의 역할을 맞춘다.
 *
 * 연결 · 다른 컬렉션이나 보기로 변경 · 해제 (`catalogBindingCommand`) 가 같은 step 에서 이 명령을 돌린다 (Undo 한 번).
 * 「원천의 열」 은 Chart 가 실제로 읽는 행의 열이다 — 연결이면 보기 사슬의 **결과 schema** (묶기 · 집계가 있으면 묶음
 * 열과 집계 이름 — F14), 아니면 표본 행의 열. 행을 읽는 경로 (`catalogBoundRows` — HC7) 는 건드리지 않는다: 순수한
 * schema 계산이다. 맞추는 규칙은 rendering 의 `reconcileChartRoles` 하나다.
 */
import { peekChartFile } from "../../../../../packages/shared/src/components/chart/source/fileStore";
import {
  chartColumnTypeOfField,
  chartColumnsOfRows,
  chartFieldRefs,
  FIELD_ID_PATH_JOIN,
  chartFamilyOf,
  CHART_ROLE_KEYS,
  chartRoleDef,
  chartRoleUse,
  createChartInitialProps,
  getChartFamily,
  reconcileChartRoles,
  standardizeChartSampleProps,
  type ChartRow,
  type ChartSourceColumn,
  type ChartType,
} from "@composition/rendering";
import { fieldAutoRank } from "../../../../../packages/shared/src/collections/fieldMeaning";
import { referenceCellFields } from "../../../../../packages/shared/src/collections/referenceCells";
import { catalogReferenceTargets } from "../../../../../packages/shared/src/catalog/runtime/referenceTargets";
import { setFields } from "../../../../../packages/shared/src/catalog/commands";
import { readPropSource } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import type {
  CatalogReader,
  DataBindingRef,
  NodeEntry,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingViews } from "../../../../../packages/shared/src/catalog/runtime/viewQuery";
import {
  viewRefusedAggregates,
  viewResultSchema,
  viewRunSchema,
  type ViewRunField,
} from "../../../../../packages/shared/src/collections/view/evaluate";

/**
 * 연결의 원천 열 — 컬렉션 schema 를 보기 사슬로 접은 결과 schema. 컬렉션 schema 의 필드는 id (`#id` 로 저장 —
 * 필드 색인에 등록된다), 결과에만 있는 집계 열은 id 없이 key 로 (Phase 0 — 결과 열은 색인에 없다).
 */
export function chartBindingColumns(
  reader: Pick<CatalogReader, "getEntry">,
  binding: DataBindingRef,
): (ChartSourceColumn & { label?: string })[] | undefined {
  const collection = reader.getEntry(binding.collectionId as never);
  if (collection?.kind !== "collection") return undefined;
  // (id 가 없는 필드는 key 로 부른다.)
  const schema = viewRunSchema(
    collection.schema
      .filter((field) => typeof field.key === "string" && field.key !== "")
      .map((field) => (field.id ? field : { ...field, id: field.key })),
  );
  const ids = new Set(
    collection.schema.flatMap((field) => (field.id ? [field.id] : [])),
  );
  const autos = new Map(
    collection.schema.map((field) => [
      field.id ?? field.key,
      fieldAutoRank(field, collection),
    ]),
  );
  const refused = new Set<string>();
  let result: readonly ViewRunField[] = schema;
  const views = catalogBindingViews(reader, binding) ?? [];
  for (const query of views) {
    // (거절되는 집계의 열은 늘 비어 있다 — 비율의 합을 값으로 고르지 않는다.)
    for (const name of viewRefusedAggregates(query, result)) refused.add(name);
    result = viewResultSchema(query, result);
  }
  // ADR-338 — 참조를 따라 읽는 열 (행이 그 셀을 든다 — 묶은 보기의 행에는 없다).
  const isGrouped = views.some((query) => query.groupBy || query.aggregates);
  const references = isGrouped
    ? []
    : referenceCellFields(collection.schema, catalogReferenceTargets(reader));
  // 보기가 만든 집계 열은 선언이 없다 (표의 순서). 작성자가 묶은 열은 key 여도 고를 수 있다 — 맨 뒤다.
  const autoIn = (id: string): "avoid" | number => {
    if (refused.has(id)) return "avoid";
    const auto = autos.get(id) ?? 0;
    return auto === "avoid" && isGrouped ? 6 : auto;
  };
  return [
    ...result.map((field) => ({
      key: field.key,
      ...(ids.has(field.id) ? { id: field.id } : {}),

      auto: autoIn(field.id),
      // 숫자 · 날짜 밖 (boolean · 목록 …) 은 글자 열로 고른다 (범주 · 계열 역할이 받는다).
      type: chartColumnTypeOfField(field.type) ?? "string",
    })),
    ...references.map((field) => ({
      key: field.key,
      id: field.path.join(FIELD_ID_PATH_JOIN),
      type: chartColumnTypeOfField(field.type) ?? "string",
      label: field.steps.join(" › "),
    })),
  ];
}

/**
 * Design 패널이 고른 Chart 의 원천 열 (연결이 없으면 undefined — 표본 행의 열을 쓴다).
 *
 * 패널의 `elementId` 는 graph 의 노드 id 가 아니라 **record identity** 다 (`<부모>/<노드>::<노드>`) — 노드는 record 의
 * `sourceId` 로 찾는다. Why (2026-12-03, ADR-328 Phase 5 live): identity 로 `graph.getEntry` 를 불러 늘 undefined 였고,
 * 묶고 합친 보기에 연결한 Chart 의 열 선택지가 보기 결과 (집계 열 — key) 가 아니라 컬렉션 필드 (`#id`) 였다 —
 * 고른 값이 원천에 없는 열이라 그 역할 · 레이어가 그려지지 않았다.
 */
export function chartPanelSourceColumns(
  workspace: {
    root: {
      domInputs: { get(id: string): { sourceId?: string } | undefined };
    };
    runtime: { graph: Pick<CatalogReader, "getEntry"> };
  },
  elementId: string,
): ChartSourceColumn[] | undefined {
  const graph = workspace.runtime.graph;
  const sourceId = workspace.root.domInputs.get(elementId)?.sourceId;
  const node = graph.getEntry((sourceId ?? elementId) as never);
  return node?.kind === "node" && node.binding
    ? chartBindingColumns(graph, node.binding)
    : undefined;
}

/** 역할 맞춤이 읽는 값 — 역할 밖에서는 종류 · 형태 · X 스케일 · 표본 행 · 레이어. */
const RECONCILE_KEYS = [
  "chartType",
  "dataMode",
  "dimensionScale",
  "data",
  "layers",
  ...CHART_ROLE_KEYS,
];

const sameValue = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

type LayerValues = { id?: unknown; value?: unknown; valueLow?: unknown };

/** 연결이 비운 레이어 값 필드 (`""`) 를 물려받은 같은 id 레이어의 것으로 — 표본에서 읽힐 때만, 다른 칸은 그대로. */
function restoredLayers(
  layers: readonly unknown[],
  inherited: readonly unknown[],
  reads: (ref: unknown) => boolean,
): unknown[] {
  return layers.map((item) => {
    const layer = item as LayerValues;
    const from = inherited.find(
      (other) => (other as LayerValues)?.id === layer?.id,
    ) as LayerValues | undefined;
    if (!layer || !from) return item;
    const next = { ...layer };
    for (const slot of ["value", "valueLow"] as const)
      if (next[slot] === "" && reads(from[slot])) next[slot] = from[slot];
    return next;
  });
}

/** 컴포넌트의 instance 가 원본에서 물려받는 연결 — 자기 연결이 없으면 화면은 이것을 읽는다. */
function inheritedBinding(
  reader: CatalogReader,
  entry: NodeEntry,
): DataBindingRef | undefined {
  const seen = new Set<string>();
  let definitionId: string = entry.definitionId;
  while (!definitionId.startsWith("lib:") && !seen.has(definitionId)) {
    seen.add(definitionId);
    const definition = reader.getEntry(definitionId as never);
    if (definition?.kind !== "definition" || !definition.templateRootId) return;
    const root = reader.getEntry(definition.templateRootId as never);
    if (root?.kind !== "node") return;
    if (root.binding) return root.binding;
    definitionId = root.definitionId;
  }
  return undefined;
}

/**
 * 이 Chart 노드의 원천이 `binding` 으로 바뀔 때 역할 patch 명령 (바꿀 것이 없으면 undefined).
 *
 * 값은 **보이는 값** (자기 값 ⊕ 물려받은 값) 으로 읽는다 — 컴포넌트의 instance 는 종류 · 표본 · 역할을 원본에서
 * 물려받고, 자기 값만 읽으면 Scatter 사본을 Bar 로 본다. 지금 지정이 새 원천에서 읽히지 않으면 물려받은 지정이
 * 읽히는 한 그것으로 돌아간다. 쓸 때는 원하는 값이 물려받은 값이면 자기 값을 지운다.
 */
export function chartBindingRolesCommand(
  reader: CatalogReader,
  nodeId: string,
  binding: DataBindingRef | undefined,
  /** ADR-352 Phase 4 — 원천이 데이터 파일이다: 그 파일의 열. */
  file?: readonly ChartSourceColumn[],
): CatalogCommand | undefined {
  const entry = reader.getEntry(nodeId as never) as NodeEntry | undefined;
  if (entry?.kind !== "node") return undefined;
  const current: Record<string, unknown> = {};
  const inherited: Record<string, unknown> = {};
  for (const key of RECONCILE_KEYS) {
    const reading = readPropSource(
      reader,
      { kind: "node", id: nodeId as never },
      key,
    );
    if (reading.value !== undefined) current[key] = reading.value;
    if (reading.inherited.value !== undefined)
      inherited[key] = reading.inherited.value;
  }
  const chartType = (current.chartType ?? "bar") as ChartType;
  const base: Record<string, unknown> = { ...current, chartType };
  // 해제해도 원본이 연결돼 있으면 표본이 아니라 원본의 표를 읽는다.
  const source = binding ?? inheritedBinding(reader, entry);
  // ADR-352 Phase 4 — 물려받은 데이터 파일로 돌아간다. 아직 읽지 않았으면 열을 모른다: 자기 역할을 지워 원본의 역할로 읽는다.
  const kept =
    binding || file
      ? undefined
      : readPropSource(
          reader,
          { kind: "node", id: nodeId as never },
          "dataAsset",
        ).value;
  if (kept) {
    const held = peekChartFile(String(kept));
    if (held.status === "ready") file = chartColumnsOfRows(held.rows);
    else {
      const own = [...CHART_ROLE_KEYS, "dimensionScale"].filter(
        (key) => key in entry.props,
      );
      return own.length
        ? setFields({
            targets: [{ kind: "node", id: nodeId as never }],
            props: Object.fromEntries(
              own.map((key) => [key, { kind: "remove" as const }]),
            ),
            label: "Unbind data",
          })
        : undefined;
    }
  }
  let columns: ChartSourceColumn[] | undefined;
  let sample: Record<string, unknown> | undefined;
  if (file) columns = [...file];
  else if (source) {
    // (ADR-338 — 참조를 따라 읽는 열은 작성자가 고른다: 지금 가리키는 것만 두고 자동 지정에는 쓰지 않는다.)
    const held = new Set(chartFieldRefs(current));
    columns = chartBindingColumns(reader, source)?.flatMap((column) =>
      !column.label
        ? [column]
        : held.has(`#${column.id}`)
          ? [{ ...column, auto: "avoid" as const }]
          : [],
    );
  } else {
    // 해제 — 표본으로 돌아간다 (표본 행은 연결 중에도 보존돼 있다). 그 종류의 표본 지정은 family 가 로드돼 있을 때만
    //   (아니면 형이 맞는 표본 열로 — 보장은 「표본으로 다시 그려진다」 까지).
    const rows = (
      Array.isArray(current.data)
        ? current.data
        : createChartInitialProps().data
    ) as ChartRow[];
    columns = chartColumnsOfRows(rows);
    const familyId = chartFamilyOf(chartType);
    const family = familyId ? getChartFamily(familyId) : undefined;
    sample = family
      ? (standardizeChartSampleProps(
          chartType,
          family.sampleProps(chartType as never),
        ) as Record<string, unknown>)
      : {};
  }
  if (!columns) return undefined;
  const known = new Set(
    columns.flatMap((column) =>
      column.id ? [column.key, `#${column.id}`] : [column.key],
    ),
  );
  const reads = (value: unknown): boolean => {
    const refs = Array.isArray(value) ? value : [value];
    return (
      refs.length > 0 &&
      refs.every((ref) => typeof ref === "string" && known.has(ref))
    );
  };
  // (빈 글자는 사용자가 해제한 칸 — 물려받은 값으로 되살리지 않는다. 그 칸은 아래 맞춤이 다시 정한다.)
  for (const key of CHART_ROLE_KEYS)
    if (current[key] !== "" && !reads(current[key]) && reads(inherited[key]))
      base[key] = inherited[key];
  if (Array.isArray(base.layers) && Array.isArray(inherited.layers))
    base.layers = restoredLayers(base.layers, inherited.layers, reads);
  // Chart 원본 template 은 필수 역할의 기본 열 이름을 든다 (`metric: "value"`). 이 노드가 적은 값이 아니면 작성자의
  //   지정이 아니라 「값 없음」 이다 — 그 이름의 열이 표의 key 여도 두던 것이다 (ADR-355 live 2027-01-01). 원천에 없는 열을 가리키는 선택 역할은 그리는 쪽이 해제로 읽는다 (`resolveChartRoleDefaults`).
  //   앞의 표에서 고른 열이 이 표에 없어 물려받은 이름으로 돌아온 값도 같다.
  for (const key of CHART_ROLE_KEYS)
    if (
      !(key in entry.props && sameValue(base[key], current[key])) &&
      base[key] !== undefined &&
      sameValue(base[key], chartRoleDef(key)?.defaultField)
    )
      delete base[key];
  // (필수 칸의 해제는 앞의 표에 고를 열이 없었다는 뜻이다 — 이 표에서는 기본 열 이름부터 다시 본다.)
  for (const key of CHART_ROLE_KEYS)
    if (
      (base[key] === "" ||
        (Array.isArray(base[key]) && !(base[key] as unknown[]).length)) &&
      chartRoleUse(base as never, key)?.required
    )
      delete base[key];
  const patch = reconcileChartRoles({
    props: base as never,
    columns,
    ...(sample ? { sample } : {}),
  });
  // (파일의 선은 시간 축으로만 그린다 — `buildChartLargeIndex`.)
  if (file && chartType === "line") patch.dimensionScale = "time";
  const props: Record<
    string,
    { kind: "set"; value: never } | { kind: "remove" }
  > = {};
  for (const key of RECONCILE_KEYS) {
    if (key === "chartType" || key === "data") continue;
    let wanted = key in patch ? patch[key] : base[key];
    if (sameValue(wanted, current[key])) continue;
    // 필수 칸의 「값 없음」 = 기본 열 이름. 물려받은 값이 있으면 지우는 것으로는 그 이름이 되지 않는다 — 원천에 그
    //   열이 있으면 이름을 적는다. 그 밖은 지운다 (선택 칸의 남는 값은 원천에 없는 열이면 해제로 읽힌다).
    const fallback = chartRoleDef(key)?.defaultField;
    if (
      wanted === undefined &&
      inherited[key] !== undefined &&
      chartRoleUse(base as never, key)?.required &&
      typeof fallback === "string" &&
      known.has(fallback)
    )
      wanted = fallback;
    if (wanted === undefined || sameValue(wanted, inherited[key])) {
      if (key in entry.props) props[key] = { kind: "remove" };
    } else props[key] = { kind: "set", value: wanted as never };
  }
  if (Object.keys(props).length === 0) return undefined;
  return setFields({
    targets: [{ kind: "node", id: nodeId as never }],
    props: props as never,
    label: binding ? "Bind data" : "Unbind data",
  });
}
