/**
 * ADR-327 — Chart 표식의 key · 항목 (본문 Decision 3 · 4 · 5, breakdown §3 · §4.1 · §4.2).
 *
 * key 종류는 Chart 종류가 아니라 「지금 형태 (`ChartForm`) + 키 역할이 채워졌는가」 로 정한다 — 행 정책
 * (`families/rowPolicy.ts`) 이 묶는 조건과 같다:
 * - **row** — 표식 = 행 하나. key = 행 key (`chartRowKeys` — `idKey` 열 → 원천 기본 key → `id` · `key` · `value` →
 *   `row-N`, 값 그대로 · 번호 없음). 항목 = 그 행 (같은 key 의 행은 모두).
 * - **group** — 같은 선택 역할 값의 행을 합친 표식. key = 그 값의 JSON 배열. 항목 = 선택 역할 열 + 가산 역할의 합.
 * - **derived** — 계산 표식 (histogram 표본의 구간). key = 대상 id. 항목 = 대상의 계산 값 (`ChartTarget.item`).
 * - **none** — 대상이 하나뿐 (meter · 범주 없는 gauge). 선택 없이 `onAction` 만 — key `""`, 항목 = 합친 행 하나.
 *
 * 역할 표 · 필드 참조만 읽는다 (family chunk 를 부르지 않는다) — 패널이 첫 화면에서 항목 필드를 읽어도 계산 코드가
 * 번들에 들지 않는다 (HC4).
 */
import { chartPropsWantTargets } from "./brushKinds";
import { getChartFamily } from "./families/registry";
import { chartHasLayers } from "./layerModel";
import { chartOptions } from "./options";
import { fieldKey, readLabel } from "./fieldRef";
import {
  chartActiveForm,
  chartRoleDef,
  resolveChartRoleDefaults,
} from "./roles";
import type { ChartRoleDef } from "./roles";
import { toFiniteNumber } from "./finite";
import { chartFamilyOf } from "./types";
import type {
  ChartDiagnostic,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  ChartTargetPart,
} from "./types";

type RoleKey = ChartRoleDef["key"];

export type ChartKeyKind = "row" | "group" | "derived" | "none";

export interface ChartSelectSpec {
  kind: ChartKeyKind;
  /** group — key 를 이루는 역할 (그 순서의 값 배열이 key). */
  roles?: readonly RoleKey[];
  /**
   * columns 형태 — key 끝에 값 열 이름 (group: 범주 × 값 열, row: scatter 의 행 × 값 열). 대상은 값 열을 들지
   * 않아 대상 key 는 표식 identity 를 싣는 Phase 2 가 낸다.
   */
  byColumn?: true;
  /**
   * 같은 그림의 다른 대상 종류의 id 앞머리 — sankey 노드 (`node-`) · chord 마디 (`group-`). 노드는 흐름 여럿의 행을
   * 가리켜 흐름 key 를 내지 않는다 (노드 이름 key 는 표식 identity 와 같이 Phase 2).
   */
  nodeTargets?: string;
  /**
   * 계층 (treemap · sunburst) — 대상이 제 key (트리 경로 — `treePathKey`) 를 싣고, 항목은 그 대상의 행을 합친다 (가지는
   * 잎 여럿의 행이라 행의 group key 로는 못 고른다 — breakdown §3 「노드 · 가지 key」).
   */
  targetKeys?: true;
}

const refsOf = (value: unknown): readonly unknown[] =>
  Array.isArray(value) ? value : value === undefined ? [] : [value];

/** 역할 값들의 행 key (`fields` 역할은 열 여럿). 풀리지 않는 참조 · 빈 값이면 null. */
function roleColumns(
  props: ChartProps,
  roles: readonly RoleKey[],
): string[] | null {
  const record = props as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const role of roles) {
    const refs = refsOf(record[role]);
    if (refs.length === 0) return null;
    for (const ref of refs) {
      const col = fieldKey(ref);
      if (col === null) return null;
      out.push(col);
    }
  }
  return out;
}

/**
 * group key 의 열 — 채운 역할의 열만 (수리 검증 H7). 스스로 합치는 형태 (시리즈 격자) 는 빈 시리즈도 한 값으로
 * 묶는다 — 시리즈를 비운 단일 시리즈 bar 의 key 는 범주 하나다 (`roleColumns` 처럼 null 이면 항목이 모두 빠진다).
 */
function groupColumns(props: ChartProps, roles: readonly RoleKey[]): string[] {
  const record = props as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const role of roles)
    for (const ref of refsOf(record[role])) {
      const col = fieldKey(ref);
      if (col !== null) out.push(col);
    }
  return out;
}

/** 형태마다 선택 역할이 행 정책의 키와 다른 종류 (breakdown §3). */
const SELECT_ROLES: Partial<Record<string, readonly RoleKey[]>> = {
  // 선 = 항목 — 시점 × 항목으로 묶어도 고르는 것은 항목의 선.
  bump: ["color"],
  slope: ["color"],
  // 상자 · 능선 = 범주 (표본을 범주로 모은 표식).
  box: ["dimension"],
  ridgeline: ["dimension"],
};

/** 대상이 제 key 를 싣는 계층 종류 (`network/tree.ts`). */
const TARGET_KEYS: ReadonlySet<string> = new Set([
  "treemap",
  "sunburst",
  "choropleth",
]);

/** ADR-352 Phase 6 — 행 하나가 표식이면서 대상이 제 key 를 싣는 종류: 노드는 행 여럿이거나 접을 수 있는 것만 고른다. */
const ROW_TARGET_KEYS: ReadonlySet<string> = new Set(["nodeTree", "nodeLink"]);
/** 계산한 표식 (구간 · 묶음 · 칸) — 대상 id 가 key 이고 항목은 계산 값이다. */
const DERIVED_TYPES: ReadonlySet<string> = new Set([
  "histogram",
  "ecdf",
  "hexbin",
]);

/** 흐름 그림의 노드 대상 id 앞머리 (`network/links.ts`). */
const NODE_TARGETS: Partial<Record<string, string>> = {
  sankey: "node-",
  chord: "group-",
};

/** 지금 형태의 key 종류 (props 는 역할 기본값을 푼 것 — `resolveChartRoleDefaults`). */
export function chartSelectSpec(props: ChartProps): ChartSelectSpec {
  const form = chartActiveForm(props);
  // (scatter 의 columns 형태 — 행 × 값 열이 점 하나: key = [행 key, 열 이름]. parallel 의 값 열은 축이라 행 = 선.)
  if (ROW_TARGET_KEYS.has(props.chartType))
    return { kind: "row", targetKeys: true };
  if (form.rows === "row")
    return props.chartType === "scatter" && form.id === "columns"
      ? { kind: "row", byColumn: true }
      : { kind: "row" };
  if (form.rows === "sample") {
    if (props.chartType === "beeswarm" || props.chartType === "density2d")
      return { kind: "row" };
    if (DERIVED_TYPES.has(props.chartType)) return { kind: "derived" };
    return { kind: "group", roles: SELECT_ROLES[props.chartType] ?? [] };
  }
  if (form.key.length === 0) return { kind: "none" };
  // 스스로 합치지 않는 형태에서 키 역할이 비면 행 정책이 묶지 않는다 — 행 하나가 표식 (gauge 는 모든 행이 하나).
  if (!form.grouped && roleColumns(props, form.key) === null)
    return { kind: form.wholeWithoutKey ? "none" : "row" };
  const roles = SELECT_ROLES[props.chartType] ?? form.key;
  const nodes = NODE_TARGETS[props.chartType];
  if (nodes) return { kind: "group", roles, nodeTargets: nodes };
  if (TARGET_KEYS.has(props.chartType))
    return { kind: "group", roles, targetKeys: true };
  return form.id === "columns"
    ? { kind: "group", roles, byColumn: true }
    : { kind: "group", roles };
}

/** 행 정책의 문자열 key 읽기 — Table 의 `readStringField` 와 같다 (빈 글자 · 글자도 숫자도 아닌 값은 없음). */
function keyText(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number") return String(value);
  return null;
}

const DEFAULT_KEY_COLUMNS = ["id", "key", "value"] as const;

/**
 * 행마다 key (Decision 4). `idKey` 열 → 원천의 기본 key (`dataKeys` — Table 과 같은 순서로 resolver 가 낸 것) →
 * `id` · `key` · `value` 열 → `row-N`. 값 그대로 — 같은 값의 행은 key 를 같이 쓴다.
 */
export function chartRowKeys(
  props: Pick<ChartProps, "idKey" | "dataKeys">,
  rows: readonly ChartRow[],
): string[] {
  const idCol = fieldKey(props.idKey);
  const given = props.dataKeys;
  return rows.map((row, index) => {
    if (idCol !== null) {
      const own = keyText(row[idCol]);
      if (own !== null) return own;
    }
    const delivered = given?.[index];
    if (delivered !== undefined) return delivered;
    for (const col of DEFAULT_KEY_COLUMNS) {
      const value = keyText(row[col]);
      if (value !== null) return value;
    }
    return `row-${index + 1}`;
  });
}

/**
 * ADR-327 Phase 3 — 대상 하나 형태 (key 종류 `none` — 모든 행이 한 항목, gauge · meter) 의 실행 key. 그 표식은 고를 수
 * 없고 (선택 단위가 없다 — 칠 규칙) `onAction` 만 받는다 — key `""` 는 provider 가 합친 행 하나로 읽는다
 * (`chartItemsOf` 의 `none`). 다른 종류는 없다.
 */
export function chartWholeActionKey(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
): "" | undefined {
  return chartSelectSpec(resolveChartRoleDefaults(inputProps, rows)).kind ===
    "none"
    ? ""
    : undefined;
}

/** 선택 · key 열이 켜진 Chart 인가 — 꺼져 있으면 scene 은 지금과 같다 (HC1). */
export const chartSelecting = (
  props: Pick<ChartProps, "selectionMode">,
): boolean =>
  props.selectionMode === "single" || props.selectionMode === "multiple";

/** choropleth 의 표식 열 — 표식은 나라와 달리 행 하나가 항목이다. */
const markerColumn = (props: ChartProps): string | null =>
  props.chartType === "choropleth" ? fieldKey(props.longitudeField) : null;

/**
 * `rows.duplicateKey` (warning) — 행 key 종류의 Chart 에서 key 열 값이 겹친다 (같은 값의 행은 같이 선택된다).
 * key 열 (`idKey`) 을 고르거나 선택을 켠 Chart 만 본다.
 */
export function chartRowKeyDiagnostics(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
): ChartDiagnostic[] {
  if (!inputProps.idKey && !chartSelecting(inputProps)) return [];
  const props = resolveChartRoleDefaults(inputProps, rows);
  const lon = markerColumn(props);
  if (chartSelectSpec(props).kind !== "row" && lon === null) return [];
  const seen = new Set<string>();
  for (const [i, key] of chartRowKeys(props, rows).entries()) {
    // (나라의 행은 나라 코드로 고른다 — 행 key 는 표식만.)
    if (lon !== null && readLabel(rows[i]!, lon) === "") continue;
    if (seen.has(key))
      return [
        {
          code: "rows.duplicateKey",
          severity: "warning",
          message: `rows share the key "${key}" — they are selected together`,
          value: key,
        },
      ];
    seen.add(key);
  }
  return [];
}

/** group key — 선택 역할 열 값의 JSON 배열 (`seriesIdentity()` 와 같은 방식). */
function groupKeyOf(row: ChartRow, columns: readonly string[]): string {
  return JSON.stringify(columns.map((col) => readLabel(row, col)));
}

/**
 * 대상 하나의 선택 key (breakdown §3). 대상이 가리키는 원본 행 (`ChartTarget.rows`) 이 한 표식이 아니면 (시리즈가
 * 여럿인 띠 · 기타 묶음 · 계층의 가지) 없다 — 띠 안의 부분은 Phase 2 가 표식 identity 로 고른다.
 */
export function chartTargetSelectKey(
  spec: ChartSelectSpec,
  target: Pick<ChartTarget, "id" | "rows" | "title" | "selectKey">,
  rows: readonly ChartRow[],
  rowKeys: readonly string[],
  columns: readonly string[] | null,
): string | undefined {
  switch (spec.kind) {
    case "none":
      return undefined;
    case "derived":
      return target.id;
    case "row": {
      if (spec.targetKeys) return target.selectKey;
      if (spec.byColumn || target.rows.length === 0) return undefined;
      const key = rowKeys[target.rows[0]!];
      return target.rows.every((r) => rowKeys[r] === key) ? key : undefined;
    }
    case "group": {
      // (계층 — 대상이 싣고 온 트리 경로 key. 노드 — [노드 이름] (제목이 노드 이름이다 — `network/links.ts`).)
      if (spec.targetKeys) return target.selectKey;
      if (
        spec.nodeTargets !== undefined &&
        target.id.startsWith(spec.nodeTargets)
      )
        return JSON.stringify([target.title]);
      if (spec.byColumn || columns === null || target.rows.length === 0)
        return undefined;
      const first = rows[target.rows[0]!];
      if (!first) return undefined;
      const key = groupKeyOf(first, columns);
      return target.rows.every((r) => {
        const row = rows[r];
        return row !== undefined && groupKeyOf(row, columns) === key;
      })
        ? key
        : undefined;
    }
  }
}

/**
 * ADR-327 Phase 2 — 격자 칸 (범주 × 시리즈) 의 선택 key. `cellRows` = 그 칸의 원본 행 (`seriesCellRows`), `column` = 그
 * 칸의 시리즈 원본 키 (columns 형태의 값 열 이름). 칸의 행이 한 표식일 때만 key 가 있다 — 모든 행의 key 가 같아야
 * 한다. 집계 bucket · 기타 · 다른 표기가 합쳐진 시간 범주처럼 여러 표식을 합친 칸은 없다 (칠 규칙 2). 부분 key ·
 * 선택 칠 · `!item` (`chartItemsOf`) 이 이 한 함수를 읽는다. 선택 단위가 칸이 아닌 형태 (계산 · 대상 하나) 는 null.
 */
export function chartCellKeys(
  props: ChartProps,
  rows: readonly ChartRow[],
):
  ((cellRows: readonly number[], column: string) => string | undefined) | null {
  const spec = chartSelectSpec(props);
  if (spec.kind === "row") {
    const keys = chartRowKeys(props, rows);
    return (cellRows, column) => {
      if (cellRows.length === 0) return undefined;
      const key = keys[cellRows[0]!];
      if (key === undefined || !cellRows.every((r) => keys[r] === key))
        return undefined;
      return spec.byColumn ? JSON.stringify([key, column]) : key;
    };
  }
  if (spec.kind !== "group") return null;
  const columns = groupColumns(props, spec.roles ?? []);
  return (cellRows, column) => {
    if (cellRows.length === 0) return undefined;
    const first = rows[cellRows[0]!];
    if (!first) return undefined;
    const key = groupKeyOf(first, columns);
    if (
      !cellRows.every((r) => {
        const row = rows[r];
        return row !== undefined && groupKeyOf(row, columns) === key;
      })
    )
      return undefined;
    return spec.byColumn
      ? JSON.stringify([...(JSON.parse(key) as unknown[]), column])
      : key;
  };
}

/** ADR-327 Phase 2 — scene 이 모은 칸 하나 (부분의 히트 모양 · 그 칸의 원본 행). `whole` = 칸이 곧 대상 (산점도 점). */
export interface ChartSceneCell {
  target: string;
  series: number;
  rows: readonly number[];
  column: string;
  whole?: true;
  shape: Omit<ChartTargetPart, "selectKey" | "series">;
}

/**
 * scene 의 대상에 선택 key 를 싣는다 — 선택을 켠 Chart 만 (`selectionMode` single · multiple). 꺼져 있으면 scene
 * 그대로 (HC1). `props` 는 scene 을 계산한 것 (역할 기본값을 푼 것) 이다.
 */
export function withChartSelectKeys(
  props: ChartProps,
  rows: readonly ChartRow[],
  scene: ChartScene,
  /** ADR-327 Phase 2 — 기존 7 종류의 칸 (대상 안 부분 · 산점도 점). 없으면 대상 key 만. */
  cells?: readonly ChartSceneCell[],
): ChartScene {
  if (!chartSelecting(props) || !scene.targets?.length) return scene;
  const spec = chartSelectSpec(props);
  if (spec.kind === "none") return scene;
  const rowKeys = spec.kind === "row" ? chartRowKeys(props, rows) : [];
  const columns =
    spec.kind === "group" ? groupColumns(props, spec.roles ?? []) : null;
  const cellKey = cells?.length ? chartCellKeys(props, rows) : null;
  const byTarget = new Map<string, ChartSceneCell[]>();
  if (cellKey)
    for (const cell of cells!) {
      const list = byTarget.get(cell.target);
      if (list) list.push(cell);
      else byTarget.set(cell.target, [cell]);
    }
  return {
    ...scene,
    targets: scene.targets.map((target) => {
      // (ADR-328 — 레이어 조합의 점 · 레이어가 낸 대상은 조립부가 key 를 실었다 — breakdown §6.2.)
      if (target.layer !== undefined) return target;
      const own = byTarget.get(target.id);
      // (칸이 곧 대상 — 산점도의 점: key 는 그 칸의 것. columns 형태의 [행 key, 열 이름] 도.)
      if (own?.[0]?.whole) {
        const key = cellKey!(own[0].rows, own[0].column);
        return key === undefined ? target : { ...target, selectKey: key };
      }
      const selectKey = chartTargetSelectKey(
        spec,
        target,
        rows,
        rowKeys,
        columns,
      );
      const parts: ChartTargetPart[] = [];
      for (const cell of own ?? []) {
        const key = cellKey!(cell.rows, cell.column);
        if (key !== undefined)
          parts.push({ selectKey: key, series: cell.series, ...cell.shape });
      }
      if (selectKey === undefined && parts.length === 0) return target;
      return {
        ...target,
        ...(selectKey !== undefined ? { selectKey } : {}),
        // (ADR-328 — 범주 레이어가 먼저 실은 부분은 base 부분 뒤에 남긴다.)
        ...(parts.length > 0
          ? { parts: target.parts ? [...parts, ...target.parts] : parts }
          : {}),
      };
    }),
  };
}

/** 지금 형태의 가산 역할 열 (선택 역할 제외) — group 항목이 더하는 값. */
function additiveColumns(
  props: ChartProps,
  except: readonly RoleKey[],
): string[] {
  const record = props as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const use of chartActiveForm(props).roles) {
    if (except.includes(use.role)) continue;
    if (!chartRoleDef(use.role)?.additive) continue;
    for (const ref of refsOf(record[use.role])) {
      const col = fieldKey(ref);
      if (col !== null && !out.includes(col)) out.push(col);
    }
  }
  return out;
}

/** 행 여럿을 한 항목으로 — 고정 열은 첫 행, 가산 열은 더한다 (비숫자는 결측 — 행 정책과 같다). */
function mergedItem(
  rows: readonly ChartRow[],
  indices: readonly number[],
  keep: readonly string[],
  add: readonly string[],
): Record<string, unknown> {
  const first = rows[indices[0]!] ?? {};
  const item: Record<string, unknown> = {};
  for (const col of keep) item[col] = first[col];
  for (const col of add) {
    let total: number | null = null;
    for (const i of indices) {
      const n = toFiniteNumber(rows[i]?.[col]);
      if (n !== null) total = (total ?? 0) + n;
    }
    item[col] = total;
  }
  return item;
}

/**
 * `!item` 의 항목 (Decision 5) — 그린 Chart 의 행 · 대상에서. `wanted` = key 목록 또는 `"all"` (그린 표식 전부).
 * - row: 그 key 의 행 (같은 key 의 행은 모두), group: key 마다 합친 항목, derived: 대상의 계산 값, none: key 가 무엇이든
 *   모든 행을 합친 항목 하나 (대상 하나 — `onAction` 의 key 는 `""`).
 * `targets` 는 그린 scene의 표식과 부분 key, 원본 행 번호, 계산 값을 제공한다.
 */
export function chartItemsOf(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  wanted: readonly string[] | "all",
  targets?: readonly ChartTarget[],
): Record<string, unknown>[] {
  // ADR-328 §6.2 — 레이어 표식의 항목은 조립 chunk 가 낸다 (점 = 원본 행, 범주 레이어 = 범주 열 + 그 값의 합). chunk 는
  //   그 Chart 를 그린 것 — family base (box · candlestick) 는 자기 family, 그 밖은 `category`.
  const layered = chartHasLayers(inputProps)
    ? getChartFamily(
        chartFamilyOf(inputProps.chartType) ?? "category",
      )?.layerItems?.(inputProps, rows, wanted, targets)
    : undefined;
  if (!layered) return baseItemsOf(inputProps, rows, wanted, targets);
  // (레이어 key 만 고른 선택 — base 항목은 없다.)
  return layered.wanted !== "all" &&
    wanted.length > 0 &&
    layered.wanted.length === 0
    ? layered.items
    : [
        ...baseItemsOf(inputProps, rows, layered.wanted, layered.targets),
        ...layered.items,
      ];
}

function baseItemsOf(
  inputProps: ChartProps,
  rows: readonly ChartRow[],
  wanted: readonly string[] | "all",
  targets?: readonly ChartTarget[],
): Record<string, unknown>[] {
  const props = resolveChartRoleDefaults(inputProps, rows);
  const spec = chartSelectSpec(props);
  const requested = wanted === "all" ? undefined : new Set(wanted);
  let want = requested;
  // 값 열을 공유하는 행 하나에 여러 표식이 있다. 범례·창에 실제 남은 option만 항목으로 읽는다.
  if (spec.byColumn && targets) {
    const drawnKeys = chartOptions(targets, true).flatMap((option) =>
      option.key === undefined ? [] : [option.key],
    );
    if (drawnKeys.length || !targets.length || chartSelecting(props))
      want = new Set(
        drawnKeys.filter((key) => !requested || requested.has(key)),
      );
  }
  // (수리 검증 M3 — the rows the drawn marks stand for: a row no mark drew (a map point off the
  //  globe) is no item — a scene that drew no mark has none (수리 검증 2). Without a drawn scene
  //  (not drawn yet), or one that makes no targets (no tooltip, selection, rule, range select or
  //  sync — `chartPropsWantTargets`) every row.)
  const drawnRows =
    targets && (targets.length > 0 || chartPropsWantTargets(props))
      ? new Set(targets.flatMap((target) => target.rows))
      : undefined;
  const drawn = (i: number) => !drawnRows || drawnRows.has(i);
  switch (spec.kind) {
    case "row": {
      const keys = chartRowKeys(props, rows);
      const valueCols = spec.byColumn
        ? (roleColumns(props, ["valueFields"]) ?? [])
        : [];
      // (행 여럿을 가리키는 대상 (관계망의 노드) 을 골랐다 — 그 행들을 합친 항목 하나.)
      const joined =
        spec.targetKeys && want && targets
          ? targets.flatMap((target) =>
              target.selectKey !== undefined &&
              want.has(target.selectKey) &&
              target.rows.length > 0 &&
              !target.rows.some((r) => keys[r] === target.selectKey)
                ? [sameItem(props, rows, target)]
                : [],
            )
          : [];
      const own = rows.flatMap((row, i) => {
        if (!drawn(i)) return [];
        if (!spec.byColumn)
          return !want || want.has(keys[i]!) ? [{ ...row }] : [];
        // (행 × 값 열 — 그 점의 행.)
        return valueCols.some(
          (col) => !want || want.has(JSON.stringify([keys[i], col])),
        )
          ? [{ ...row }]
          : [];
      });
      return joined.length ? [...own, ...joined] : own;
    }
    case "derived":
      return (targets ?? []).flatMap((target) =>
        target.item &&
        (!want ||
          want.has(target.id) ||
          target.selectedBy?.some((key) => want!.has(key)))
          ? [{ ...target.item }]
          : [],
      );
    case "none": {
      // (대상이 하나 — key 가 무엇이든 (`onAction` 의 `""` 는 key 목록 `[]` 로 온다) 그 대상의 합친 행.)
      if (rows.length === 0) return [];
      const form = chartActiveForm(props);
      const keep = roleColumns(props, form.key) ?? [];
      return [
        mergedItem(
          rows,
          rows.map((_, i) => i),
          keep,
          additiveColumns(props, form.key),
        ),
      ];
    }
    case "group": {
      const roles = spec.roles ?? [];
      const columns = groupColumns(props, roles);
      const add = additiveColumns(props, roles);
      // (노드 · 가지 · 계층의 잎 — 고른 key 의 대상이 든 행을 합친 항목 하나. 키 역할 열은 그 행에서 값이 모두 같은 것만
      //  (breakdown §3). `"all"` 은 그린 표식 (흐름 · 잎) 만 — 아래 묶음.)
      const out: Record<string, unknown>[] = [];
      let rest = want;
      // (choropleth 의 값은 행의 합이 아닐 수 있고 같은 나라의 표기가 갈린다 — `"all"` 도 그린 나라에서 읽는다.)
      const drawnAll = !want && props.chartType === "choropleth";
      if (
        targets &&
        (drawnAll || (want && (spec.targetKeys || spec.nodeTargets)))
      ) {
        rest = new Set(want);
        for (const target of targets) {
          const key = target.selectKey;
          if (
            target.rows.length === 0 ||
            (!drawnAll && (key === undefined || !rest.has(key)))
          )
            continue;
          if (
            !spec.targetKeys &&
            !target.id.startsWith(spec.nodeTargets as string)
          )
            continue;
          // (표식의 key 는 행 key 라 겹칠 수 있다 — 같이 고른 것은 모두 항목이다.)
          if (key !== undefined && !target.id.startsWith("marker-"))
            rest.delete(key);
          // (그린 값이 행의 합이 아니다 — 평균 · 첫 행을 쓴 나라.)
          if (target.item) {
            out.push({ ...target.item });
            continue;
          }
          const same = columns.filter((col) => {
            const first = readLabel(rows[target.rows[0]!] ?? {}, col);
            return target.rows.every(
              (r) => readLabel(rows[r] ?? {}, col) === first,
            );
          });
          out.push(mergedItem(rows, target.rows, same, add));
        }
        if (spec.targetKeys || rest.size === 0) return out;
      }
      if (spec.byColumn) {
        // columns 형태 — 범주 × 값 열 (key = [범주 값…, 열 이름]).
        const groups = groupRows(rows, columns);
        for (const [key, indices] of groups) {
          if (!indices.some(drawn)) continue;
          for (const col of add) {
            const columnKey = JSON.stringify([...JSON.parse(key), col]);
            if (rest && !rest.has(columnKey)) continue;
            out.push(mergedItem(rows, indices, columns, [col]));
          }
        }
        return out;
      }
      for (const [key, indices] of groupRows(rows, columns))
        if ((!rest || rest.has(key)) && indices.some(drawn))
          out.push(mergedItem(rows, indices, columns, add));
      return out;
    }
  }
}

/** 대상의 행을 합친 항목 — 모든 행에서 같은 열과 더할 수 있는 값. */
function sameItem(
  props: ChartProps,
  rows: readonly ChartRow[],
  target: Pick<ChartTarget, "rows">,
): Record<string, unknown> {
  const own = target.rows.map((r) => rows[r] ?? {});
  const add = additiveColumns(props, []);
  const same = Object.keys(own[0] ?? {}).filter(
    (col) =>
      !add.includes(col) && own.every((row) => row[col] === own[0]![col]),
  );
  return mergedItem(rows, target.rows, same, add);
}

function groupRows(
  rows: readonly ChartRow[],
  columns: readonly string[],
): Map<string, number[]> {
  const groups = new Map<string, number[]>();
  rows.forEach((row, i) => {
    const key = groupKeyOf(row, columns);
    const at = groups.get(key);
    if (at) at.push(i);
    else groups.set(key, [i]);
  });
  return groups;
}

/** 계산 표식의 항목 필드 (Decision 3 — 계산 값). */
export const CHART_DERIVED_ITEM_FIELDS = [
  "binStart",
  "binEnd",
  "count",
] as const;
const DERIVED_FIELDS: Readonly<Record<string, readonly string[]>> = {
  ecdf: ["value", "share", "count"],
  hexbin: ["x", "y", "count", "sum", "mean"],
};

/**
 * `!item` 의 필드 목록 (breakdown §4.2 · 리뷰 m4) — 그 Chart 의 항목이 갖는 열. runtime 의 항목 (`chartItemsOf`) 과
 * 패널의 값 고르기가 이 목록을 같이 읽는다. `sourceColumns` = 원천의 열 (연결 안 한 Chart 는 표본 열).
 */
export function chartItemFields(
  inputProps: ChartProps,
  sourceColumns: readonly string[],
): string[] {
  const sample: ChartRow[] = [
    Object.fromEntries(sourceColumns.map((col) => [col, ""])),
  ];
  const props = resolveChartRoleDefaults(inputProps, sample);
  const spec = chartSelectSpec(props);
  // ADR-328 §6.2 — 점 레이어의 항목은 원본 행 (원천의 열 전부), 범주 레이어는 그 값 열을 더한다.
  const layers: readonly { type?: unknown; value?: unknown }[] = Array.isArray(
    inputProps.layers,
  )
    ? inputProps.layers
    : [];
  if (layers.length > 0)
    return unique([
      ...baseItemFields(props, spec, sourceColumns),
      ...(layers.some((l) => /catter$/.test(String(l?.type)))
        ? sourceColumns
        : []),
      ...layers.flatMap((l) => fieldKey(l?.value) ?? []),
    ]);
  return baseItemFields(props, spec, sourceColumns);
}

function baseItemFields(
  props: ChartProps,
  spec: ChartSelectSpec,
  sourceColumns: readonly string[],
): string[] {
  switch (spec.kind) {
    case "row":
      return [...sourceColumns];
    case "derived":
      return [
        ...(DERIVED_FIELDS[props.chartType] ?? CHART_DERIVED_ITEM_FIELDS),
      ];
    case "none": {
      const form = chartActiveForm(props);
      return unique([
        ...(roleColumns(props, form.key) ?? []),
        ...additiveColumns(props, form.key),
      ]);
    }
    case "group": {
      const roles = spec.roles ?? [];
      return unique([
        ...groupColumns(props, roles),
        ...additiveColumns(props, roles),
        ...(markerColumn(props) !== null ? sourceColumns : []),
      ]);
    }
  }
}

const unique = (list: readonly string[]): string[] => [...new Set(list)];
